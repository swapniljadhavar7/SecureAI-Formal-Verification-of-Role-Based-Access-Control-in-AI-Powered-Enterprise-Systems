import { prisma } from "@/lib/prisma";
import { viewsAtByUser } from "@/lib/views";
import { getStandingsForUsers } from "@/lib/creator-progress";
import { compareRanks, RANK_ORDER } from "@/lib/rank";
import type { CreatorRank } from "@/generated/prisma/client";

const DAY_MS = 24 * 60 * 60 * 1000;

export type LeaderboardRow = {
  /** Position inside the cohort. */
  rank: number;
  userId: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  tier: CreatorRank;
  /** Views gained on live posts in the window. */
  views: number;
  virality: number;
  /** "2 of 4 to Gold" -- for the viewer's own row. */
  nextRankLine: string | null;
};

export type Leaderboard = {
  /** Every cohort, lowest rank first, with how many creators sit in it. */
  cohorts: { tier: CreatorRank; count: number }[];
  /** Rows for the requested cohort, ranked. */
  rows: LeaderboardRow[];
  tier: CreatorRank;
  /** The viewer's own cohort, when a viewer was given. */
  viewerTier: CreatorRank | null;
};

/**
 * Creators ranked by views gained in the last 30 days, inside one rank
 * cohort at a time. A Rookie never sees a Legend above them: the board is
 * the people they can actually beat. Ties break on virality. Creators with
 * no views in the window still count toward their cohort's size but don't
 * take a place on the board.
 */
export async function getLeaderboard({
  tier,
  viewerId = null,
  windowDays = 30,
  now = new Date(),
  allTiers = false,
}: {
  /** Which cohort to render. Defaults to the viewer's, or the busiest. */
  tier?: CreatorRank;
  viewerId?: string | null;
  windowDays?: number;
  now?: Date;
  /** Every creator in one list rather than a single cohort -- the board
   * the dashboard shows, where the point is the whole field. */
  allTiers?: boolean;
} = {}): Promise<Leaderboard> {
  const creators = await prisma.user.findMany({
    where: { role: "CREATOR", suspendedAt: null },
    select: { id: true, displayName: true, email: true, avatarUrl: true },
  });
  const ids = creators.map((c) => c.id);
  const [standings, atNow, atStart] = await Promise.all([
    getStandingsForUsers(ids),
    viewsAtByUser(ids, now, null),
    viewsAtByUser(ids, new Date(now.getTime() - windowDays * DAY_MS), null),
  ]);

  const counts = new Map<CreatorRank, number>();
  for (const s of standings.values()) counts.set(s.rank.rank, (counts.get(s.rank.rank) ?? 0) + 1);
  const cohorts = RANK_ORDER.map((t) => ({ tier: t, count: counts.get(t) ?? 0 }));

  const viewerTier = viewerId ? standings.get(viewerId)?.rank.rank : undefined;
  const busiest = [...cohorts].sort((a, b) => b.count - a.count || compareRanks(a.tier, b.tier))[0]
    ?.tier;
  const chosen: CreatorRank = tier ?? viewerTier ?? busiest ?? "ROOKIE";

  const rows = creators
    .map((c) => {
      const s = standings.get(c.id)!;
      return {
        userId: c.id,
        displayName: c.displayName,
        email: c.email,
        avatarUrl: c.avatarUrl,
        tier: s.rank.rank,
        views: Math.max(0, (atNow.get(c.id) ?? 0) - (atStart.get(c.id) ?? 0)),
        virality: s.virality.score,
        nextRankLine:
          c.id === viewerId && s.rank.next
            ? `${s.rank.metCount} of ${s.rank.benchmarks.length} to ${s.rank.next.charAt(0)}${s.rank.next.slice(1).toLowerCase()}`
            : null,
      };
    })
    .filter((r) => (allTiers || r.tier === chosen) && r.views > 0)
    .sort((a, b) => b.views - a.views || b.virality - a.virality)
    .map((r, i) => ({ rank: i + 1, ...r }));

  return { cohorts, rows, tier: chosen, viewerTier: viewerTier ?? null };
}
