import { prisma } from "@/lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A creator's money, in the shapes the dashboard offers.
 *
 * Every figure here is derived from rows, never estimated:
 *
 *   lifetime   every Earning ever computed for them
 *   month      earnings whose clip was submitted this calendar month
 *   settled    earnings past their campaign's view-lock window (or locked)
 *   settling   earnings still inside their campaign's view-lock window
 *
 * settled + settling equals lifetime.
 */
export type CreatorEarnings = {
  lifetimeCents: number;
  monthCents: number;
  monthLabel: string;
  settledCents: number;
  settlingCents: number;
  settlingClips: number;
  nextUnlockAt: Date | null;
};

export async function getCreatorEarnings(
  userId: string,
  now: Date = new Date(),
): Promise<CreatorEarnings> {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [lifetime, month, rows] = await Promise.all([
    prisma.earning.aggregate({ where: { userId }, _sum: { amountCents: true } }),
    prisma.earning.aggregate({
      where: { userId, submittedAt: { gte: monthStart, lt: nextMonth } },
      _sum: { amountCents: true },
    }),
    prisma.earning.findMany({
      where: { userId, amountCents: { gt: 0 } },
      select: {
        amountCents: true,
        locked: true,
        submittedAt: true,
        campaign: { select: { viewLockDays: true } },
      },
    }),
  ]);

  let settledCents = 0;
  let settlingCents = 0;
  let settlingClips = 0;
  let nextUnlockAt: Date | null = null;
  for (const e of rows) {
    const unlockAt = new Date(e.submittedAt.getTime() + e.campaign.viewLockDays * DAY_MS);
    if (e.locked || unlockAt <= now) {
      settledCents += e.amountCents;
      continue;
    }
    settlingCents += e.amountCents;
    settlingClips += 1;
    if (!nextUnlockAt || unlockAt < nextUnlockAt) nextUnlockAt = unlockAt;
  }

  return {
    lifetimeCents: lifetime._sum.amountCents ?? 0,
    monthCents: month._sum.amountCents ?? 0,
    monthLabel: now.toLocaleDateString("en-US", { month: "long" }),
    settledCents,
    settlingCents,
    settlingClips,
    nextUnlockAt,
  };
}

export type CampaignStanding = {
  campaignId: string;
  brandName: string;
  logoUrl: string | null;
  /** Distinct clips posted for this campaign, however many platforms each went to. */
  videos: number;
  /** Clips posted but not yet approved, so not yet earning. */
  awaitingReview: number;
  viewsCounted: number;
  earnedCents: number;
  /** Of what they've earned, how much is still inside the view-lock window. */
  settlingCents: number;
};

/**
 * Each campaign the creator is approved on, with what it has actually
 * done for them.
 *
 * What a campaign can honestly say is how much it earned and how much of
 * that is still settling -- so that's what it says.
 */
export async function getCampaignStandings(userId: string): Promise<CampaignStanding[]> {
  const enrollments = await prisma.campaignEnrollment.findMany({
    where: { userId, status: "APPROVED" },
    select: {
      campaign: { select: { id: true, brandName: true, logoUrl: true, status: true } },
    },
  });
  const campaigns = enrollments.map((e) => e.campaign).filter((c) => c.status !== "ENDED");
  if (campaigns.length === 0) return [];
  const ids = campaigns.map((c) => c.id);

  const [earnings, submissions] = await Promise.all([
    prisma.earning.findMany({
      where: { userId, campaignId: { in: ids } },
      select: { campaignId: true, amountCents: true, viewsCounted: true, locked: true },
    }),
    prisma.submission.findMany({
      where: { userId, campaignId: { in: ids } },
      select: {
        campaignId: true,
        clipGroupId: true,
        id: true,
        status: true,
        linkedAccount: { select: { removedAt: true } },
      },
    }),
  ]);

  return campaigns
    .map((c) => {
      const mine = earnings.filter((e) => e.campaignId === c.id);
      const subs = submissions.filter((s) => s.campaignId === c.id);
      // A clip posted to three platforms is one video. Rows without a
      // group haven't been matched yet, so each counts as its own.
      const clips = new Set(subs.map((s) => s.clipGroupId ?? s.id));
      const pendingClips = new Set(
        subs
          // A removed account's clips keep their history but wait for nothing.
          .filter((s) => s.status === "PENDING" || s.status === "NEEDS_CHANGES")
          .filter((s) => s.linkedAccount.removedAt === null)
          .map((s) => s.clipGroupId ?? s.id),
      );
      return {
        campaignId: c.id,
        brandName: c.brandName,
        logoUrl: c.logoUrl,
        videos: clips.size,
        awaitingReview: pendingClips.size,
        viewsCounted: mine.reduce((n, e) => n + e.viewsCounted, 0),
        earnedCents: mine.reduce((n, e) => n + e.amountCents, 0),
        settlingCents: mine.filter((e) => !e.locked).reduce((n, e) => n + e.amountCents, 0),
      };
    })
    .sort((a, b) => b.earnedCents - a.earnedCents || b.videos - a.videos);
}
