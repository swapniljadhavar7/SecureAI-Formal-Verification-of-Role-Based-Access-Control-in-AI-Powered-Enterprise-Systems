import { prisma } from "@/lib/prisma";
import { computeClipPayout } from "@/lib/clip-payout";
import { resolveCreatorPay } from "@/lib/pay-structure-server";
import { refreshTrialState } from "@/lib/trial-server";
import type { Campaign } from "@/generated/prisma/client";

/**
 * Recomputes (or creates) the single Earning for a clip group -- pay is per
 * unique video, not per platform, so a clip's earning depends on every
 * platform submission in the group, not just the one that just changed.
 * Call this after any submission in a clip group is approved or rejected.
 *
 * Only pays once the video is live on every platform the campaign requires
 * (all of them still APPROVED, not just submitted). How views are counted
 * from there depends on the pay model and the two are not the same -- see
 * computeClipPayout, which owns that decision and is unit-tested against it.
 * This function is just the database around that math.
 */
export async function recomputeClipEarning(
  campaign: Campaign,
  userId: string,
  clipGroupId: string,
): Promise<void> {
  const clipSubmissions = await prisma.submission.findMany({
    where: { clipGroupId },
    select: { id: true, platform: true, status: true, submittedAt: true },
  });
  if (clipSubmissions.length === 0) return;

  const approved = clipSubmissions.filter((s) => s.status === "APPROVED");

  const snapshots = await prisma.viewSnapshot.findMany({
    where: { submissionId: { in: approved.map((s) => s.id) } },
    orderBy: { capturedAt: "desc" },
  });
  const latestViewsBySubmission = new Map<string, number>();
  for (const snap of snapshots) {
    if (!latestViewsBySubmission.has(snap.submissionId)) {
      latestViewsBySubmission.set(snap.submissionId, snap.viewCount);
    }
  }
  // Not the campaign's pay -- THIS creator's. Two creators on one campaign
  // can be on different offers, and one mid-trial is on trial terms, so the
  // structure has to be resolved per creator rather than read off the
  // campaign. resolveCreatorPay is the only place that decision is made.
  const [pay, otherClipsTotal] = await Promise.all([
    resolveCreatorPay(campaign.id, userId),
    campaign.perPlatformCapCents === null
      ? Promise.resolve(null)
      : prisma.earning.aggregate({
          where: { campaignId: campaign.id, userId, clipGroupId: { not: clipGroupId } },
          _sum: { amountCents: true },
        }),
  ]);

  const { structure } = pay;
  const { sumViews, payoutViews, payoutPlatform, amountCents, basePartCents, variablePartCents } =
    computeClipPayout({
      payModel: structure.payModel,
      cpmCents: structure.cpmCents,
      basePayCents: structure.basePayCents,
      tiers: structure.tiers,
      minViewsThreshold: campaign.minViewsThreshold,
      perVideoCapCents: campaign.perVideoCapCents,
      perPlatformCapCents: campaign.perPlatformCapCents,
      requiredPlatforms: campaign.requiredPlatforms,
      approved: approved.map((s) => ({
        platform: s.platform,
        views: latestViewsBySubmission.get(s.id) ?? 0,
      })),
      otherClipsEarnedCents: otherClipsTotal?._sum.amountCents ?? 0,
    });

  const earliestSubmittedAt = clipSubmissions.reduce(
    (earliest, s) => (s.submittedAt < earliest ? s.submittedAt : earliest),
    clipSubmissions[0].submittedAt,
  );

  const existing = await prisma.earning.findUnique({
    where: { clipGroupId },
    select: { locked: true },
  });

  // Locking is the point of no return: it's what makes an earning payable, and
  // a payout may already have gone out against it. Recomputing the amount now
  // would let a late view correction move money that's already been sent --
  // silently pushing the creator's balance negative if it shrank. Views keep
  // updating for reporting; the money is settled.
  if (existing?.locked) {
    await prisma.earning.update({
      where: { clipGroupId },
      data: { viewsCounted: sumViews },
    });
    await refreshTrialState(campaign.id, userId);
    return;
  }

  await prisma.earning.upsert({
    where: { clipGroupId },
    create: {
      clipGroupId,
      userId,
      campaignId: campaign.id,
      viewsCounted: sumViews,
      payoutViews,
      payoutPlatform,
      amountCents,
      basePartCents,
      variablePartCents,
      paidOfferId: pay.offer?.id ?? null,
      paidAsTrial: pay.source === "trial",
      submittedAt: earliestSubmittedAt,
    },
    update: {
      viewsCounted: sumViews,
      payoutViews,
      payoutPlatform,
      amountCents,
      basePartCents,
      variablePartCents,
      paidOfferId: pay.offer?.id ?? null,
      paidAsTrial: pay.source === "trial",
      computedAt: new Date(),
    },
  });

  // This function is what runs after every approval and every view sync,
  // which is exactly when a creator's trial progress can change. Calling it
  // from here rather than from each of the eight call sites means a new
  // path cannot forget to, and refreshTrialState only ever moves a trial to
  // "awaiting decision" -- it never passes anyone.
  await refreshTrialState(campaign.id, userId);
}
