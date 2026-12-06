import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { MobileMenuRows } from "@/components/layout/mobile-home-menu";
import { CREATOR_SECTIONS, TAB_HREFS } from "@/components/layout/nav-config";
import { prisma } from "@/lib/prisma";
import { LineChart } from "@/components/charts/line-chart";
import { EarningsHero } from "@/components/dashboard/earnings-hero";
import { CampaignStandings } from "@/components/dashboard/campaign-standings";
import { RankStrip } from "@/components/rank/rank-strip";
import { LeaderboardCard } from "@/components/leaderboard/leaderboard-card";
import { RankUpCelebration } from "@/components/rank/rank-up-celebration";
import { formatCents } from "@/lib/money";
import { computeEarningsSummary, earningsLast30 } from "@/lib/dashboard";
import { getCreatorEarnings, getCampaignStandings } from "@/lib/creator-earnings";
import { getLeaderboard } from "@/lib/leaderboard";
import { earningsSentence } from "@/lib/insights";
import { getCreatorProgress } from "@/lib/creator-progress";

export const dynamic = "force-dynamic";

/** The figure inside the sentence takes the accent; the rest stays quiet. */
function Insight({ sentence, highlight }: { sentence: string; highlight: string }) {
  if (!highlight || !sentence.includes(highlight)) {
    return <p className="text-lg font-medium text-balance">{sentence}</p>;
  }
  const [before, after] = sentence.split(highlight);
  return (
    <p className="text-lg font-medium text-balance">
      {before}
      <span className="text-primary tabular-nums">{highlight}</span>
      {after}
    </p>
  );
}

/**
 * The money first, then the campaigns it came from, then the ladder and
 * what each rung is worth.
 */
export default async function CreatorDashboard() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/creator");
  }
  const userId = session.user.id;

  const [user, earnings, progress] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.earning.findMany({
      where: { userId },
      orderBy: { computedAt: "asc" },
      include: { campaign: { select: { brandName: true } } },
    }),
    getCreatorProgress(userId),
  ]);
  const [money, standings, board] = await Promise.all([
    getCreatorEarnings(userId),
    getCampaignStandings(userId),
    getLeaderboard({ viewerId: userId, allTiers: true }),
  ]);

  const { totalEarningsCents, chartPoints } = computeEarningsSummary(earnings);
  const insight = earningsSentence({
    ...earningsLast30(earnings),
    allTimeCents: totalEarningsCents,
    formatCents,
  });

  return (
    <>
      {/* Outside the animated wrapper: its transform would trap a fixed overlay inside the page box. */}
      {progress.newRankUp && (
        <RankUpCelebration rank={progress.newRankUp} displayName={user.displayName} />
      )}
      <div className="flex flex-col gap-8">
        {/* Rank, in one line. What it's worth lives behind the "i". */}
        <RankStrip standing={progress.rank} />

        {/* The money, biggest -- it's why anyone opens this page. */}
        <section className="flex flex-col gap-6">
          <EarningsHero earnings={money} />
        </section>

        {/* Where the money comes from. */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-h5">Your campaigns</h2>
            <Link
              href="/creator/campaigns"
              className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Browse more
            </Link>
          </div>
          <CampaignStandings standings={standings} />
        </section>

        {/* The chart, with its conclusion above it, and the leaderboard
            beside it -- both are "how it's going". */}
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
          <div className="flex min-w-0 flex-col gap-4">
            <Insight sentence={insight.sentence} highlight={insight.highlight} />
            <LineChart
              minimal
              format="cents"
              points={chartPoints.map((p) => ({
                label: new Date(p.date).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                }),
                value: p.cumulativeCents,
              }))}
              emptyMessage="Your earnings will draw here once a submission is approved."
            />
          </div>
          <div className="flex flex-col gap-6">
            <LeaderboardCard rows={board.rows} viewerId={userId} />
          </div>
        </section>

        {/* On a phone the bottom bar carries the four daily destinations;
            everything else is here, in the same sections as the sidebar. */}
        {CREATOR_SECTIONS.map((section) => {
          const rows = section.items.filter((item) => !TAB_HREFS.has(item.href));
          return (
            <MobileMenuRows
              key={section.heading ?? "top"}
              title={section.heading ?? undefined}
              rows={rows}
            />
          );
        })}
      </div>
    </>
  );
}
