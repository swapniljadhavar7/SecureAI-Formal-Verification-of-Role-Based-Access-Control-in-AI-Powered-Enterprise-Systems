import { prisma } from "@/lib/prisma";
import { getLatestViews } from "@/lib/views";
import {
  computeRank,
  RANK_LABELS,
  RANK_ORDER,
  rankIndex,
  type RankMetrics,
  type RankStanding,
} from "@/lib/rank";
import { computeVirality, viralityPercentile, type Virality } from "@/lib/virality";
import { notify } from "@/lib/notifications";
import { logActivity } from "@/lib/activity-log";
import type { CreatorRank, Platform } from "@/generated/prisma/client";

/** What every list that shows creators needs: rank and virality. */
export type CreatorStanding = {
  userId: string;
  rank: RankStanding;
  virality: Virality;
  metrics: RankMetrics;
};

type ClipRow = {
  key: string;
  userId: string;
  campaignId: string;
  firstPostedAt: Date;
  views: number;
  platforms: Set<Platform>;
};

/**
 * Every creator's clips in one pass: one row per unique video with its
 * total views across platforms. Rejected copies don't count -- a video an
 * admin sent back isn't a campaign video -- but pending ones do: the skill
 * of making something travel doesn't wait for review.
 */
async function loadClips(userIds: string[]): Promise<Map<string, ClipRow[]>> {
  const byUser = new Map<string, ClipRow[]>();
  if (userIds.length === 0) return byUser;

  const submissions = await prisma.submission.findMany({
    where: {
      userId: { in: userIds },
      status: { not: "REJECTED" },
      linkedAccount: { removedAt: null },
    },
    select: {
      id: true,
      userId: true,
      campaignId: true,
      clipGroupId: true,
      platform: true,
      submittedAt: true,
    },
  });
  const views = await getLatestViews(submissions.map((s) => s.id));

  const byKey = new Map<string, ClipRow>();
  for (const s of submissions) {
    const key = s.clipGroupId ?? s.id;
    const row = byKey.get(key);
    if (row) {
      row.views += views.get(s.id) ?? 0;
      row.platforms.add(s.platform);
      if (s.submittedAt < row.firstPostedAt) row.firstPostedAt = s.submittedAt;
    } else {
      byKey.set(key, {
        key,
        userId: s.userId,
        campaignId: s.campaignId,
        firstPostedAt: s.submittedAt,
        views: views.get(s.id) ?? 0,
        platforms: new Set([s.platform]),
      });
    }
  }
  for (const row of byKey.values()) {
    const list = byUser.get(row.userId) ?? [];
    list.push(row);
    byUser.set(row.userId, list);
  }
  return byUser;
}

/**
 * Rank and virality for a set of creators from a handful of queries. Rank
 * metrics are per campaign, best campaign wins; virality is across
 * everything.
 */
export async function getStandingsForUsers(
  userIds: string[],
): Promise<Map<string, CreatorStanding>> {
  const full = await computeStandings(userIds);
  return new Map([...full].map(([id, { clips: _clips, ...standing }]) => [id, standing]));
}

async function computeStandings(
  userIds: string[],
): Promise<Map<string, CreatorStanding & { clips: ClipRow[] }>> {
  const result = new Map<string, CreatorStanding & { clips: ClipRow[] }>();
  if (userIds.length === 0) return result;

  const [clipsByUser, earnings] = await Promise.all([
    loadClips(userIds),
    prisma.earning.groupBy({
      by: ["userId", "campaignId"],
      where: { userId: { in: userIds } },
      _sum: { amountCents: true },
    }),
  ]);

  const earningsByUser = new Map<string, Map<string, number>>();
  for (const e of earnings) {
    const m = earningsByUser.get(e.userId) ?? new Map<string, number>();
    m.set(e.campaignId, e._sum.amountCents ?? 0);
    earningsByUser.set(e.userId, m);
  }
  for (const userId of userIds) {
    const clips = clipsByUser.get(userId) ?? [];
    // Per-campaign, then the best campaign for each metric.
    const perCampaign = new Map<string, { views: number; videos: number; topVideo: number }>();
    for (const c of clips) {
      const entry = perCampaign.get(c.campaignId) ?? { views: 0, videos: 0, topVideo: 0 };
      entry.views += c.views;
      entry.videos += 1;
      entry.topVideo = Math.max(entry.topVideo, c.views);
      perCampaign.set(c.campaignId, entry);
    }
    const metrics: RankMetrics = {
      views: Math.max(0, ...[...perCampaign.values()].map((v) => v.views)),
      videos: Math.max(0, ...[...perCampaign.values()].map((v) => v.videos)),
      topVideo: Math.max(0, ...[...perCampaign.values()].map((v) => v.topVideo)),
      earnings: Math.max(0, ...[...(earningsByUser.get(userId)?.values() ?? [])]),
    };

    result.set(userId, {
      userId,
      rank: computeRank(metrics),
      virality: computeVirality(clips.map((c) => c.views)),
      metrics,
      clips,
    });
  }
  return result;
}

/* ------------------------------------------------------------------------ */
/* The creator's own dashboard                                               */
/* ------------------------------------------------------------------------ */

export type CreatorProgress = CreatorStanding & {
  /** Every rank reached, oldest first, with when. */
  rankHistory: { rank: CreatorRank; achievedAt: Date; seenAt: Date | null }[];
  /** The highest rank reached that hasn't been celebrated yet. */
  newRankUp: CreatorRank | null;
  percentile: number | null;
};

/**
 * Writes a RankEvent for every rung the creator has now reached but never
 * recorded, and notifies them of the highest new one. Idempotent: the
 * unique (userId, rank) index makes a second call a no-op.
 */
async function recordRankUps(
  userId: string,
  reached: CreatorRank,
  existing: { rank: CreatorRank }[],
): Promise<CreatorRank | null> {
  const have = new Set(existing.map((e) => e.rank));
  const missing = RANK_ORDER.filter((r) => rankIndex(r) <= rankIndex(reached) && !have.has(r));
  if (missing.length === 0) return null;

  // Rookie is where everyone starts; it isn't a rank-up and gets no moment.
  // A jump of several rungs at once is one moment, for the highest -- the
  // lower rungs are recorded as already seen.
  const top = missing[missing.length - 1];
  await prisma.rankEvent.createMany({
    data: missing.map((rank) => ({
      userId,
      rank,
      seenAt: rank === top && rank !== "ROOKIE" ? null : new Date(),
    })),
    skipDuplicates: true,
  });
  if (top === "ROOKIE") return null;
  await notify(userId, "RANK_UP", `You reached ${RANK_LABELS[top]}.`, "/creator");
  logActivity({
    kind: "CREATOR",
    action: "rank.up",
    message: `Creator reached ${RANK_LABELS[top]}`,
    actorId: userId,
    targetType: "User",
    targetId: userId,
    details: { rank: top },
  });
  return top;
}

export async function getCreatorProgress(userId: string): Promise<CreatorProgress> {
  const [creators, rankEvents] = await Promise.all([
    prisma.user.findMany({ where: { role: "CREATOR", suspendedAt: null }, select: { id: true } }),
    prisma.rankEvent.findMany({ where: { userId }, orderBy: { achievedAt: "asc" } }),
  ]);

  // Everyone, so the percentile is real; this creator is in the set.
  const ids = [...new Set([userId, ...creators.map((c) => c.id)])];
  const standings = await computeStandings(ids);
  const { clips: _clips, ...mine } = standings.get(userId)!;
  const others = [...standings.values()]
    .filter((s) => s.userId !== userId && s.virality.totalVideos > 0)
    .map((s) => s.virality.score);

  const newlyReached = await recordRankUps(userId, mine.rank.rank, rankEvents);
  const unseen = rankEvents
    .filter((e) => e.seenAt === null && e.rank !== "ROOKIE")
    .sort((a, b) => rankIndex(b.rank) - rankIndex(a.rank))[0];
  const newRankUp = newlyReached ?? unseen?.rank ?? null;

  return {
    ...mine,
    rankHistory: rankEvents.map((e) => ({
      rank: e.rank,
      achievedAt: e.achievedAt,
      seenAt: e.seenAt,
    })),
    newRankUp,
    percentile: viralityPercentile(mine.virality.score, others),
  };
}
