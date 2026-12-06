/**
 * Virality: the platform's skill signal. How often a creator's videos break
 * out, scored 0-1000 like a rating rather than a percentage, so that most
 * active creators watch it move.
 *
 * Every video earns points for the highest threshold it crossed -- 1 for
 * 10K, up to 5 for 1M -- and the score is the average points per video,
 * times 200. A creator whose every video clears 10K sits at 200; every
 * video clearing 100K is 600. Videos that never crossed 10K count as zero,
 * which is the point: the denominator is everything they posted.
 */

export const VIRALITY_THRESHOLDS = [
  { views: 10_000, label: "10K", points: 1 },
  { views: 50_000, label: "50K", points: 2 },
  { views: 100_000, label: "100K", points: 3 },
  { views: 500_000, label: "500K", points: 4 },
  { views: 1_000_000, label: "1M", points: 5 },
] as const;

export const VIRALITY_MAX = 1000;

/** Below this many videos the score is provisional -- shown, but flagged. */
export const PROVISIONAL_BELOW = 5;

export type ViralityLevel = "Warming up" | "Catching" | "Breaking out" | "Viral" | "Unstoppable";

const LEVELS: { min: number; level: ViralityLevel }[] = [
  { min: 900, level: "Unstoppable" },
  { min: 600, level: "Viral" },
  { min: 300, level: "Breaking out" },
  { min: 100, level: "Catching" },
  { min: 0, level: "Warming up" },
];

export type ViralityRung = {
  label: string;
  views: number;
  /** Videos that crossed this line. */
  count: number;
  /** As a share of everything posted, 0-1. */
  share: number;
};

export type Virality = {
  score: number;
  level: ViralityLevel;
  totalVideos: number;
  provisional: boolean;
  ladder: ViralityRung[];
  /** "1 in 4 videos crosses 10K" -- the sentence beneath the number. */
  sentence: string;
};

export function viralityLevel(score: number): ViralityLevel {
  return LEVELS.find((l) => score >= l.min)!.level;
}

function pointsFor(views: number): number {
  let points = 0;
  for (const t of VIRALITY_THRESHOLDS) if (views >= t.views) points = t.points;
  return points;
}

/** "Every video", "Most videos", or "1 in N videos". */
function shareSentence(share: number, label: string): string {
  if (share >= 1) return `Every video crosses ${label}.`;
  const n = Math.round(1 / share);
  if (n <= 1) return `Most videos cross ${label}.`;
  return `1 in ${n} videos crosses ${label}.`;
}

/** `clipViews` is each posted video's total views across the platforms it's on. */
export function computeVirality(clipViews: number[]): Virality {
  const total = clipViews.length;
  const ladder: ViralityRung[] = VIRALITY_THRESHOLDS.map((t) => {
    const count = clipViews.filter((v) => v >= t.views).length;
    return { label: t.label, views: t.views, count, share: total > 0 ? count / total : 0 };
  });

  const points = clipViews.reduce((sum, v) => sum + pointsFor(v), 0);
  const score = total > 0 ? Math.round(((points / total) * VIRALITY_MAX) / 5) : 0;
  const level = viralityLevel(score);

  // Lead with the highest rung at least one video has reached.
  const top = [...ladder].reverse().find((r) => r.count > 0);
  const sentence =
    total === 0
      ? "Post a video to get a score."
      : top
        ? shareSentence(top.share, top.label)
        : `None of your ${total} video${total === 1 ? "" : "s"} has crossed 10K yet.`;

  return { score, level, totalVideos: total, provisional: total < PROVISIONAL_BELOW, ladder, sentence };
}

/** Where a score sits among peers, 0-100. `others` are other creators' scores. */
export function viralityPercentile(score: number, others: number[]): number | null {
  if (others.length < 3) return null;
  const below = others.filter((o) => o < score).length;
  return Math.round((below / others.length) * 100);
}
