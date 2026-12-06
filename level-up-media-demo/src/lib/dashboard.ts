import type { EarningsPoint } from "@/components/dashboard/earnings-chart";

export function computeEarningsSummary(
  earnings: { amountCents: number; computedAt: Date }[]
): {
  totalEarningsCents: number;
  earningsPerDayCents: number;
  chartPoints: EarningsPoint[];
} {
  const totalEarningsCents = earnings.reduce((sum, e) => sum + e.amountCents, 0);

  let earningsPerDayCents = 0;
  if (earnings.length > 0) {
    const firstEarnedAt = earnings[0].computedAt;
    const days = Math.max(
      1,
      Math.ceil((Date.now() - firstEarnedAt.getTime()) / (1000 * 60 * 60 * 24))
    );
    earningsPerDayCents = totalEarningsCents / days;
  }

  const chartPoints = earnings.reduce<EarningsPoint[]>((points, e) => {
    const previous = points[points.length - 1]?.cumulativeCents ?? 0;
    points.push({
      date: e.computedAt.toISOString(),
      cumulativeCents: previous + e.amountCents,
    });
    return points;
  }, []);

  return { totalEarningsCents, earningsPerDayCents, chartPoints };
}

/**
 * The last 30 days of earnings and which campaign most of it came from --
 * the inputs to the sentence above the earnings chart.
 */
export function earningsLast30(
  earnings: { amountCents: number; computedAt: Date; campaign: { brandName: string } }[],
  now: Date = new Date()
): { last30Cents: number; topCampaign: { brandName: string; share: number } | null } {
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const recent = earnings.filter((e) => e.computedAt >= since && e.amountCents > 0);
  const last30Cents = recent.reduce((sum, e) => sum + e.amountCents, 0);
  if (last30Cents <= 0) return { last30Cents: 0, topCampaign: null };

  const byBrand = new Map<string, number>();
  for (const e of recent) {
    byBrand.set(e.campaign.brandName, (byBrand.get(e.campaign.brandName) ?? 0) + e.amountCents);
  }
  const [brandName, cents] = [...byBrand.entries()].sort((a, b) => b[1] - a[1])[0];
  return { last30Cents, topCampaign: { brandName, share: cents / last30Cents } };
}
