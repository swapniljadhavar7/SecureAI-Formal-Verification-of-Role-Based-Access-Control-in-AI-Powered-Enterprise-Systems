import { prisma } from "@/lib/prisma";
import {
  evaluateTrial,
  nextAutomaticTrialState,
  trialDeadline,
  type TrialConfig,
  type TrialEvaluation,
  type TrialVideo,
} from "@/lib/trial";
import { hasBasePay, hasCpm } from "@/lib/pay-structure";
import type { PayModel, TrialState } from "@/generated/prisma/client";

/**
 * The database around `trial.ts`.
 *
 * The rule worth repeating here, because this is the file where it would be
 * convenient to break: nothing in this module passes a creator. It can move
 * them to PENDING_REVIEW, and `decideTrial` -- which takes an admin's id --
 * is the only way to PASSED or FAILED.
 */

export async function getTrialConfig(campaignId: string): Promise<TrialConfig | null> {
  const trial = await prisma.campaignTrial.findUnique({
    where: { campaignId },
    select: {
      maxDays: true,
      maxVideos: true,
      requiredVideos: true,
      requiredViews: true,
      requiredPlatforms: true,
    },
  });
  return trial;
}

/** Does this campaign run a trial at all? */
export async function campaignHasTrial(campaignId: string): Promise<boolean> {
  return (await prisma.campaignTrial.count({ where: { campaignId } })) > 0;
}

/**
 * The creator's trial videos, one row per clip group.
 *
 * Judged on approved submissions only: a video awaiting review has not
 * proved anything yet, and counting it would let a creator reach the
 * criteria with work that is later rejected.
 */
export async function trialVideos(
  campaignId: string,
  userId: string,
  since: Date,
): Promise<TrialVideo[]> {
  const submissions = await prisma.submission.findMany({
    where: {
      campaignId,
      userId,
      status: "APPROVED",
      clipGroupId: { not: null },
      submittedAt: { gte: since },
    },
    select: { id: true, platform: true, clipGroupId: true },
  });
  if (submissions.length === 0) return [];

  const snapshots = await prisma.viewSnapshot.findMany({
    where: { submissionId: { in: submissions.map((s) => s.id) } },
    orderBy: { capturedAt: "desc" },
    select: { submissionId: true, viewCount: true },
  });
  const latest = new Map<string, number>();
  for (const snap of snapshots) {
    if (!latest.has(snap.submissionId)) latest.set(snap.submissionId, snap.viewCount);
  }

  const byGroup = new Map<string, TrialVideo>();
  for (const submission of submissions) {
    const groupId = submission.clipGroupId as string;
    const views = latest.get(submission.id) ?? 0;
    const existing = byGroup.get(groupId);
    if (existing) {
      existing.platforms.push(submission.platform);
      // The best single platform, not the sum -- see TrialVideo.
      existing.bestPlatformViews = Math.max(existing.bestPlatformViews, views);
    } else {
      byGroup.set(groupId, {
        clipGroupId: groupId,
        platforms: [submission.platform],
        bestPlatformViews: views,
      });
    }
  }
  return [...byGroup.values()];
}

export type CreatorTrial = {
  config: TrialConfig;
  state: TrialState;
  evaluation: TrialEvaluation;
  startedAt: Date;
};

/** Everything about where one creator stands, or null if no trial applies. */
export async function creatorTrial(
  campaignId: string,
  userId: string,
  now: Date = new Date(),
): Promise<CreatorTrial | null> {
  const [config, enrollment] = await Promise.all([
    getTrialConfig(campaignId),
    prisma.campaignEnrollment.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
      select: { trialState: true, trialStartedAt: true },
    }),
  ]);
  if (!config || !enrollment || enrollment.trialState === "NONE") return null;

  const startedAt = enrollment.trialStartedAt ?? now;
  const videos = await trialVideos(campaignId, userId, startedAt);

  return {
    config,
    state: enrollment.trialState,
    evaluation: evaluateTrial(config, { startedAt, videos }, now),
    startedAt,
  };
}

/**
 * Puts a newly approved creator into the trial, when the campaign has one.
 *
 * Idempotent: approving twice does not restart the clock, because the
 * deadline is the creator's and re-approving them should not quietly extend
 * or shorten it.
 */
export async function startTrial(
  campaignId: string,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const config = await getTrialConfig(campaignId);
  if (!config) return false;

  const enrollment = await prisma.campaignEnrollment.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
    select: { trialState: true },
  });
  if (!enrollment || enrollment.trialState !== "NONE") return false;

  await prisma.campaignEnrollment.update({
    where: { campaignId_userId: { campaignId, userId } },
    data: {
      trialState: "IN_TRIAL",
      trialStartedAt: now,
      trialEndsAt: trialDeadline(config, now),
    },
  });
  return true;
}

/**
 * Moves a trial to PENDING_REVIEW if it has earned a look. Called after a
 * submission is approved or a sync updates views.
 *
 * Returns the state it settled on, so a caller can notify on a change
 * without reading the row again.
 */
export async function refreshTrialState(
  campaignId: string,
  userId: string,
  now: Date = new Date(),
): Promise<TrialState | null> {
  const trial = await creatorTrial(campaignId, userId, now);
  if (!trial) return null;

  const next = nextAutomaticTrialState(trial.state, trial.evaluation);
  if (next === null || next === trial.state) return trial.state;

  // Guarded on the state we read, so two concurrent syncs cannot both
  // decide to advance it and fire two notifications.
  const moved = await prisma.campaignEnrollment.updateMany({
    where: { campaignId, userId, trialState: trial.state },
    data: { trialState: next },
  });
  return moved.count > 0 ? next : trial.state;
}

export type TrialDecision = {
  campaignId: string;
  userId: string;
  pass: boolean;
  /** Shown to the creator when they are not continued. */
  note?: string | null;
  /** Which offer a passing creator lands on. Falls back to the trial's own. */
  offerId?: string | null;
};

/**
 * An admin's decision. The ONLY route to PASSED or FAILED.
 *
 * Passing places them on an offer and clears the trial.
 */
export async function decideTrial(
  decision: TrialDecision,
  decidedByUserId: string,
  now: Date = new Date(),
): Promise<{ state: TrialState; offerId: string | null }> {
  const { campaignId, userId, pass } = decision;

  const [enrollment, trial] = await Promise.all([
    prisma.campaignEnrollment.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
      select: { trialState: true },
    }),
    prisma.campaignTrial.findUnique({
      where: { campaignId },
      select: { passToOfferId: true },
    }),
  ]);
  if (!enrollment) throw new Error("No enrollment to decide on");
  if (enrollment.trialState === "NONE") throw new Error("This creator is not on a trial");

  const offerId = pass ? (decision.offerId ?? trial?.passToOfferId ?? null) : null;

  // A named offer must belong to this campaign. Otherwise a stale id from a
  // different campaign's ladder would silently set someone's pay.
  if (offerId) {
    const owned = await prisma.campaignOffer.count({ where: { id: offerId, campaignId } });
    if (owned === 0) throw new Error("That offer is not on this campaign");
  }

  const state: TrialState = pass ? "PASSED" : "FAILED";
  await prisma.campaignEnrollment.update({
    where: { campaignId_userId: { campaignId, userId } },
    data: {
      trialState: state,
      trialDecidedAt: now,
      trialDecidedByUserId: decidedByUserId,
      trialDecisionNote: pass ? null : decision.note?.trim() || null,
      ...(pass ? { offerId } : {}),
    },
  });

  return { state, offerId };
}

/** The review queue: everyone waiting on a decision, oldest first. */
export async function pendingTrialReviews(campaignId?: string) {
  return prisma.campaignEnrollment.findMany({
    where: { trialState: "PENDING_REVIEW", ...(campaignId ? { campaignId } : {}) },
    orderBy: { trialStartedAt: "asc" },
    select: {
      campaignId: true,
      userId: true,
      trialStartedAt: true,
      trialEndsAt: true,
      user: { select: { id: true, displayName: true, email: true } },
      campaign: { select: { id: true, brandName: true } },
    },
  });
}

export type CreatorTrialSummary = {
  /** Campaigns this creator is mid-trial on right now. */
  active: { campaignId: string; brandName: string; state: TrialState }[];
  /** Campaigns they have passed the trial on. */
  passed: { campaignId: string; brandName: string }[];
};

/**
 * Where a set of creators stand across every campaign's trial, in one read.
 *
 * Trial status is per campaign, not per person -- someone can be mid-trial
 * for one brand and long past it for another -- so a profile can only
 * honestly say "on trial somewhere, here is where". That is what this
 * returns, and why it is a list rather than a flag.
 */
export async function trialSummariesFor(
  userIds: string[],
): Promise<Map<string, CreatorTrialSummary>> {
  const byUser = new Map<string, CreatorTrialSummary>();
  if (userIds.length === 0) return byUser;

  const rows = await prisma.campaignEnrollment.findMany({
    where: {
      userId: { in: userIds },
      trialState: { in: ["IN_TRIAL", "PENDING_REVIEW", "PASSED"] },
    },
    select: {
      userId: true,
      campaignId: true,
      trialState: true,
      campaign: { select: { brandName: true } },
    },
  });

  for (const row of rows) {
    const entry = byUser.get(row.userId) ?? { active: [], passed: [] };
    if (row.trialState === "PASSED") {
      entry.passed.push({ campaignId: row.campaignId, brandName: row.campaign.brandName });
    } else {
      entry.active.push({
        campaignId: row.campaignId,
        brandName: row.campaign.brandName,
        state: row.trialState,
      });
    }
    byUser.set(row.userId, entry);
  }
  return byUser;
}

/** The filter a creator table offers: everyone, mid-trial, or past it. */
export type TrialFilter = "all" | "on-trial" | "passed";

export function parseTrialFilter(raw: string | undefined): TrialFilter {
  return raw === "on-trial" || raw === "passed" ? raw : "all";
}

/** Whether one creator belongs in the current filter. */
export function matchesTrialFilter(
  filter: TrialFilter,
  summary: CreatorTrialSummary | undefined,
): boolean {
  if (filter === "all") return true;
  if (filter === "on-trial") return (summary?.active.length ?? 0) > 0;
  // "Passed" means they finished one somewhere and are not still in another:
  // a creator mid-trial for a second brand reads as on trial, which is the
  // state that actually needs attention.
  return (summary?.passed.length ?? 0) > 0 && (summary?.active.length ?? 0) === 0;
}

/**
 * Creates, updates or removes a campaign's trial from the campaign form.
 *
 * `undefined` means the form had the trial switched off, which is how a
 * campaign says it has none -- the row's absence is the whole flag. The one
 * refusal: a trial with creators still on it is not deleted out from under
 * them, because that would silently move them onto full pay.
 *
 * The campaign form asks for the trial's pay model and the amounts that
 * model pays: a per-video amount, a CPM, or both for "base + CPM". The
 * full editor on the Pay & trial tab handles the rest.
 */
export async function applyCampaignTrial(
  campaignId: string,
  trial:
    | {
        maxDays: number | null;
        maxVideos: number | null;
        requiredVideos: number;
        requiredViews: number;
        payModel: PayModel;
        basePayCents: number;
        cpmCents: number;
      }
    | undefined,
): Promise<void> {
  if (trial === undefined) {
    const live = await prisma.campaignEnrollment.count({
      where: { campaignId, trialState: { in: ["IN_TRIAL", "PENDING_REVIEW"] } },
    });
    if (live === 0) await prisma.campaignTrial.deleteMany({ where: { campaignId } });
    return;
  }

  const rates = {
    cpmCents: hasCpm(trial.payModel) ? trial.cpmCents : null,
    basePayCents: hasBasePay(trial.payModel) ? trial.basePayCents : null,
  };
  const data = {
    maxDays: trial.maxDays,
    maxVideos: trial.maxVideos,
    requiredVideos: trial.requiredVideos,
    requiredViews: trial.requiredViews,
    payModel: trial.payModel,
    ...rates,
  };

  await prisma.campaignTrial.upsert({
    where: { campaignId },
    create: { campaignId, ...data },
    // requiredPlatforms and passToOfferId are left alone: the campaign form
    // does not ask for them, and overwriting them here would quietly undo
    // what an admin set on the Pay & trial tab.
    update: data,
  });
}
