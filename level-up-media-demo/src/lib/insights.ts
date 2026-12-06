/**
 * The sentences that sit above charts. A chart is the proof; the sentence
 * is the point -- it states the conclusion, with the number in it, so the
 * reader never has to work it out from the shape.
 */
import { PLATFORM_LABELS } from "@/lib/platform";
import { WEEKDAY_NAMES } from "@/lib/timezone";
import type { Platform } from "@/generated/prisma/client";

export function formatViewsCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`;
  return n.toLocaleString("en-US");
}

function pluralDay(weekday: number): string {
  return `${WEEKDAY_NAMES[weekday]}s`;
}

/**
 * "184K views this month, 61% from TikTok, mostly Tuesdays and Thursdays."
 * Each clause only appears when it's true enough to be worth saying: a
 * platform that leads by a whisker isn't "61% from", and a flat week has
 * no "mostly".
 */
export function campaignViewsSentence({
  totalViews,
  windowLabel,
  byPlatform,
  byWeekday,
}: {
  totalViews: number;
  /** "this month", "this week", "all time", "in this range" */
  windowLabel: string;
  byPlatform: { platform: Platform; views: number }[];
  /** Index 0 = Monday. Views attributed to the weekday the video was posted. */
  byWeekday: number[];
}): { sentence: string; highlight: string; rest: string } {
  const highlight = `${formatViewsCompact(totalViews)} views`;
  if (totalViews <= 0) {
    return { sentence: `No approved views ${windowLabel} yet.`, highlight: "", rest: "" };
  }

  const clauses: string[] = [`${highlight} ${windowLabel}`];

  const platforms = [...byPlatform].filter((p) => p.views > 0).sort((a, b) => b.views - a.views);
  if (platforms.length > 0) {
    const share = platforms[0].views / totalViews;
    if (platforms.length === 1) {
      clauses.push(`all on ${PLATFORM_LABELS[platforms[0].platform]}`);
    } else if (share >= 0.45) {
      clauses.push(`${Math.round(share * 100)}% from ${PLATFORM_LABELS[platforms[0].platform]}`);
    } else {
      clauses.push(
        `split across ${PLATFORM_LABELS[platforms[0].platform]} and ${PLATFORM_LABELS[platforms[1].platform]}`
      );
    }
  }

  const weekdayTotal = byWeekday.reduce((s, v) => s + v, 0);
  if (weekdayTotal > 0) {
    const ranked = byWeekday
      .map((views, weekday) => ({ weekday, views }))
      .sort((a, b) => b.views - a.views);
    const top = ranked[0].views / weekdayTotal;
    const topTwo = (ranked[0].views + (ranked[1]?.views ?? 0)) / weekdayTotal;
    if (top >= 0.35) {
      clauses.push(`mostly ${pluralDay(ranked[0].weekday)}`);
    } else if (topTwo >= 0.45 && ranked[1]) {
      clauses.push(`mostly ${pluralDay(ranked[0].weekday)} and ${pluralDay(ranked[1].weekday)}`);
    }
  }

  // `rest` is the sentence without its leading number, for layouts that
  // already set the number in display type above it.
  const rest = clauses.length > 1 ? `${clauses.slice(1).join(", ")}.` : "";
  return { sentence: `${clauses.join(", ")}.`, highlight, rest };
}

/** The biggest bucket in a series, as a sentence: "Sep 4 was the biggest day: 42K views." */
export function peakSentence(
  points: { label: string; value: number }[],
  unit: "views" | "posts",
  bucketNoun: "day" | "week"
): string | null {
  const peak = points.reduce<{ label: string; value: number } | null>(
    (best, p) => (p.value > (best?.value ?? 0) ? p : best),
    null
  );
  if (!peak || peak.value <= 0) return null;
  const value = unit === "views" ? `${formatViewsCompact(peak.value)} views` : `${peak.value} posts`;
  return `${peak.label} was the biggest ${bucketNoun}: ${value}.`;
}

/**
 * "$412 earned in the last 30 days, most of it from Phrasly." -- the
 * creator's earnings insight. Falls back to the all-time figure when the
 * month is empty so the sentence never reads as a shrug.
 */
export function earningsSentence({
  last30Cents,
  allTimeCents,
  topCampaign,
  formatCents,
}: {
  last30Cents: number;
  allTimeCents: number;
  topCampaign: { brandName: string; share: number } | null;
  formatCents: (cents: number) => string;
}): { sentence: string; highlight: string } {
  if (allTimeCents <= 0) {
    return { sentence: "Earnings show up here once a video is approved.", highlight: "" };
  }
  if (last30Cents <= 0) {
    const highlight = formatCents(allTimeCents);
    return { sentence: `${highlight} earned all time, nothing new in the last 30 days.`, highlight };
  }
  const highlight = formatCents(last30Cents);
  let tail = "";
  if (topCampaign && topCampaign.share >= 0.6) tail = `, most of it from ${topCampaign.brandName}`;
  else if (topCampaign && topCampaign.share >= 0.4)
    tail = `, ${Math.round(topCampaign.share * 100)}% of it from ${topCampaign.brandName}`;
  return { sentence: `${highlight} earned in the last 30 days${tail}.`, highlight };
}
