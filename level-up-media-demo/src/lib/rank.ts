/**
 * Creator rank: which cohort a creator competes in.
 *
 * Four metrics, each measured *per campaign* so a creator on one campaign
 * is judged the same as one on four: total views, unique videos, the
 * single best video, and earnings -- each taken from the campaign where
 * the creator did best. A rank is held when at least three of its four
 * benchmarks are met. Benchmarks at the bottom are deliberately
 * low: Bronze is a first week's work, so the first rank-up comes fast and
 * the leaderboard a creator lands on is one they can actually win.
 *
 * All four metrics only ever grow, so a rank is effectively never
 * lost -- there is no demotion state to design around.
 */
import type { CreatorRank } from "@/generated/prisma/client";

export const RANK_ORDER: CreatorRank[] = [
  "ROOKIE",
  "BRONZE",
  "SILVER",
  "GOLD",
  "PLATINUM",
  "DIAMOND",
  "MYTHIC",
];

export const RANK_LABELS: Record<CreatorRank, string> = {
  ROOKIE: "Rookie",
  BRONZE: "Bronze",
  SILVER: "Silver",
  GOLD: "Gold",
  PLATINUM: "Platinum",
  DIAMOND: "Diamond",
  MYTHIC: "Mythic",
};

export type MetricKey = "views" | "videos" | "topVideo" | "earnings";

export const METRIC_LABELS: Record<MetricKey, string> = {
  views: "Views on one campaign",
  videos: "Videos on one campaign",
  topVideo: "Best single video",
  earnings: "Earned on one campaign",
};

/** The creator's best per-campaign figure for each metric. */
export type RankMetrics = Record<MetricKey, number>;

/** Benchmarks to *hold* a rank. Rookie is where everyone starts. */
export const RANK_BENCHMARKS: Record<CreatorRank, RankMetrics> = {
  ROOKIE: { views: 0, videos: 0, topVideo: 0, earnings: 0 },
  BRONZE: { views: 1_000, videos: 3, topVideo: 500, earnings: 1_000 },
  SILVER: { views: 10_000, videos: 10, topVideo: 5_000, earnings: 5_000 },
  GOLD: { views: 50_000, videos: 25, topVideo: 25_000, earnings: 25_000 },
  PLATINUM: { views: 250_000, videos: 60, topVideo: 100_000, earnings: 100_000 },
  DIAMOND: { views: 1_000_000, videos: 120, topVideo: 500_000, earnings: 500_000 },
  MYTHIC: { views: 5_000_000, videos: 250, topVideo: 1_000_000, earnings: 2_000_000 },
};

export const BENCHMARKS_TO_HOLD = 3;

/**
 * What each rank is worth -- the reason to climb, in the creator's terms.
 *
 * `deals` is what opens up; `posting` is how often they may post. These are
 * the ladder's promise, written down so the dashboard can show what the
 * next rung buys rather than only what it costs.
 *
 * Nothing enforces them yet: campaign eligibility and per-day posting
 * limits aren't wired to rank anywhere in the app. Treat this as the
 * stated policy until it is.
 */
export const RANK_BENEFITS: Record<CreatorRank, { deals: string; posting: string }> = {
  ROOKIE: {
    deals: "A few beginner-friendly CPM deals",
    posting: "1-2 posts a day",
  },
  BRONZE: {
    deals: "More CPM deals open up",
    posting: "3 posts a day",
  },
  SILVER: {
    deals: "Higher-paying CPM deals",
    posting: "4-5 posts a day",
  },
  GOLD: {
    deals: "Your first retainer deals -- one or two, beginner level",
    posting: "Unlimited on CPM deals, one video a day per retainer",
  },
  PLATINUM: {
    deals: "More retainers, and they pay better",
    posting: "Several retainer posts a day",
  },
  DIAMOND: {
    deals: "High-paying retainers, on a trial first",
    posting: "The maximum every day once the trial passes",
  },
  MYTHIC: {
    deals: "Every deal on the platform, no trial",
    posting: "No limits",
  },
};

export type Benchmark = {
  key: MetricKey;
  label: string;
  current: number;
  target: number;
  met: boolean;
  /** How far along, 0-1. */
  progress: number;
};

export type RankStanding = {
  rank: CreatorRank;
  label: string;
  /** Position on the ladder, 0 = Rookie. */
  index: number;
  /** The next rank up, or null at the top. */
  next: CreatorRank | null;
  /** Benchmarks for the next rank, with the creator's current figure against each. */
  benchmarks: Benchmark[];
  metCount: number;
  /** The single benchmark closest to being met that isn't yet -- "the one to chase". */
  closest: Benchmark | null;
  /** Overall progress toward the next rank, 0-1, for the bar. */
  progress: number;
};

export function rankIndex(rank: CreatorRank): number {
  return RANK_ORDER.indexOf(rank);
}

export function compareRanks(a: CreatorRank, b: CreatorRank): number {
  return rankIndex(a) - rankIndex(b);
}

function benchmarksFor(rank: CreatorRank, metrics: RankMetrics): Benchmark[] {
  const targets = RANK_BENCHMARKS[rank];
  return (Object.keys(targets) as MetricKey[]).map((key) => {
    const target = targets[key];
    const current = metrics[key];
    return {
      key,
      label: METRIC_LABELS[key],
      current,
      target,
      met: current >= target,
      progress: target === 0 ? 1 : Math.max(0, Math.min(1, current / target)),
    };
  });
}

function holds(rank: CreatorRank, metrics: RankMetrics): boolean {
  if (rank === "ROOKIE") return true;
  return benchmarksFor(rank, metrics).filter((b) => b.met).length >= BENCHMARKS_TO_HOLD;
}

/** The highest rank whose benchmarks are met. Ranks are cumulative, so the walk stops at the first miss. */
export function computeRank(metrics: RankMetrics): RankStanding {
  let held: CreatorRank = "ROOKIE";
  for (const rank of RANK_ORDER) {
    if (holds(rank, metrics)) held = rank;
    else break;
  }
  const index = rankIndex(held);
  const next = RANK_ORDER[index + 1] ?? null;
  const benchmarks = next ? benchmarksFor(next, metrics) : [];
  const metCount = benchmarks.filter((b) => b.met).length;

  // Progress toward the next rank: the best three benchmarks' progress,
  // averaged -- since three is what it takes, the two weakest don't drag
  // the bar down for a creator who's nearly there on the other three.
  const bestThree = [...benchmarks]
    .sort((a, b) => b.progress - a.progress)
    .slice(0, BENCHMARKS_TO_HOLD);
  const progress =
    bestThree.length === 0 ? 1 : bestThree.reduce((s, b) => s + b.progress, 0) / bestThree.length;

  const closest =
    benchmarks.filter((b) => !b.met).sort((a, b) => b.progress - a.progress)[0] ?? null;

  return {
    rank: held,
    label: RANK_LABELS[held],
    index,
    next,
    benchmarks,
    metCount,
    closest,
    progress,
  };
}

/** A metric as a person reads it: "$250", "25K". */
export function formatMetric(key: MetricKey, value: number): string {
  switch (key) {
    case "earnings":
      return `$${Math.round(value / 100).toLocaleString("en-US")}`;
    case "videos":
      return value.toLocaleString("en-US");
    default:
      return value >= 1_000_000
        ? `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`
        : value >= 1_000
          ? `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}K`
          : value.toLocaleString("en-US");
  }
}
