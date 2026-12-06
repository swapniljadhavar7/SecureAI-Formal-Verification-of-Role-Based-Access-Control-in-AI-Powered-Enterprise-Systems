import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CampaignAdminNav } from "@/components/campaigns/campaign-admin-nav";
import { LineChart } from "@/components/charts/line-chart";
import { PlatformDonut } from "@/components/charts/platform-donut";
import { ActivityHeatmap } from "@/components/charts/activity-heatmap";
import { DateRangeControls } from "@/components/charts/date-range-controls";
import { TopVideosList } from "@/components/charts/top-videos-list";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { CopyButton } from "@/components/ui/copy-button";
import { RankBadge } from "@/components/rank/rank-badge";
import { getStandingsForUsers } from "@/lib/creator-progress";
import { formatCents } from "@/lib/money";
import { campaignViewsSentence, formatViewsCompact, peakSentence } from "@/lib/insights";
import {
  resolveDateRange,
  getCampaignTimeSeries,
  getPlatformBreakdown,
  getSubmissionHeatmap,
  getTopPerformingVideos,
  getViewsByWeekday,
  getViewsByCreatorCountry,
} from "@/lib/analytics";
import { WorldMap } from "@/components/charts/world-map";
import { PLATFORM_LABELS } from "@/lib/platform";
import { WEEKDAY_NAMES } from "@/lib/timezone";

export const dynamic = "force-dynamic";

const WINDOW_LABEL = {
  week: "this week",
  month: "this month",
  all: "all time",
  custom: "in this range",
} as const;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const NOUNS = [...Object.values(PLATFORM_LABELS), ...WEEKDAY_NAMES.map((d) => `${d}s`)];
const NOUN_SPLIT = new RegExp(`(${NOUNS.join("|")}|\\d+%)`, "g");
const NOUN_TEST = new RegExp(`^(${NOUNS.join("|")}|\\d+%)$`);

/** The nouns and the percentage carry the sentence; everything else stays quiet. */
function Emphasize({ text }: { text: string }) {
  return (
    <>
      {text.split(NOUN_SPLIT).map((part, i) =>
        NOUN_TEST.test(part) ? (
          <strong key={i} className="font-semibold text-foreground">
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

/**
 * A campaign at a glance: views in the window and where they came from,
 * then the creators on it.
 */
export default async function CampaignAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const { id } = await params;
  const { range, from, to } = await searchParams;
  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) {
    notFound();
  }

  const { start, end, key } = resolveDateRange(range, from, to);
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const heatmapSince = key === "all" ? ninetyDaysAgo : start;

  const [
    distinctCreators,
    distinctClips,
    earningsAgg,
    timeSeries,
    platforms,
    byWeekday,
    byCountry,
    heatmap,
    topVideos,
    roster,
  ] = await Promise.all([
    prisma.submission.findMany({
      where: { campaignId: id, submittedAt: { gte: start, lte: end } },
      distinct: ["userId"],
      select: { userId: true },
    }),
    prisma.submission.findMany({
      where: { campaignId: id, submittedAt: { gte: start, lte: end } },
      distinct: ["clipGroupId"],
      select: { clipGroupId: true },
    }),
    prisma.earning.aggregate({
      where: { campaignId: id, submittedAt: { gte: start, lte: end } },
      _sum: { viewsCounted: true, amountCents: true },
    }),
    getCampaignTimeSeries(id, start, end),
    getPlatformBreakdown(id, start, end),
    getViewsByWeekday(id, start, end),
    getViewsByCreatorCountry(id, start, end),
    getSubmissionHeatmap({ campaignId: id, since: heatmapSince }),
    getTopPerformingVideos({ campaignId: id, start, end, limit: 10 }),
    prisma.campaignEnrollment.findMany({
      where: { campaignId: id, status: "APPROVED" },
      select: {
        user: { select: { id: true, displayName: true, avatarUrl: true } },
      },
      orderBy: { decidedAt: "asc" },
    }),
  ]);

  const windowEarnings = await prisma.earning.groupBy({
    by: ["userId"],
    where: { campaignId: id, submittedAt: { gte: start, lte: end } },
    _sum: { viewsCounted: true },
  });
  const creatorNames = new Map(
    (
      await prisma.user.findMany({
        where: { id: { in: windowEarnings.map((e) => e.userId) } },
        select: { id: true, displayName: true },
      })
    ).map((u) => [u.id, u.displayName]),
  );

  const rosterStandings = await getStandingsForUsers(roster.map((r) => r.user.id));
  const rosterRows = roster
    .map((r) => {
      const s = rosterStandings.get(r.user.id)!;
      return { ...r.user, tier: s.rank.rank, virality: s.virality.score };
    })
    .sort((a, b) => b.virality - a.virality);

  // Top creators by views in the window, from the same earnings the hero counts.
  const viewsByCreator = new Map<string, number>();
  for (const e of windowEarnings) {
    viewsByCreator.set(e.userId, (viewsByCreator.get(e.userId) ?? 0) + (e._sum.viewsCounted ?? 0));
  }
  const rosterById = new Map(roster.map((r) => [r.user.id, r.user]));
  const topCreatorsByViews = [...viewsByCreator.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([userId, views]) => ({
      userId,
      views,
      displayName: rosterById.get(userId)?.displayName ?? creatorNames.get(userId) ?? "Unknown",
      avatarUrl: rosterById.get(userId)?.avatarUrl ?? null,
    }));

  const totalViews = earningsAgg._sum.viewsCounted ?? 0;
  const headline = campaignViewsSentence({
    totalViews,
    windowLabel: WINDOW_LABEL[key],
    byPlatform: platforms,
    byWeekday,
  });
  const peak = peakSentence(
    timeSeries.views,
    "views",
    timeSeries.views[0]?.label.startsWith("Week of") ? "week" : "day",
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-6">
        <CampaignAdminNav campaignId={id} active="analytics" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <BrandBadge
              logoUrl={campaign.logoUrl}
              brandName={campaign.brandName}
              className="min-w-0 text-h3"
              imageClassName="size-10"
            />
            <CopyButton
              value={`/creator/campaigns/${id}`}
              label="Copy link for creators"
              showLabel
            />
          </div>
          <DateRangeControls />
        </div>
      </div>

      {/* The headline number, and the sentence that explains it. */}
      <section className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <p className="text-h1 tabular-nums">
            {formatViewsCompact(totalViews)}
            <span className="ml-3 text-xl font-normal text-muted-foreground">
              views {WINDOW_LABEL[key]}
            </span>
          </p>
          <p className="text-lg text-muted-foreground text-balance">
            <Emphasize text={headline.rest ? capitalize(headline.rest) : headline.sentence} />
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {distinctCreators.length} creator{distinctCreators.length === 1 ? "" : "s"} posting ·{" "}
            {distinctClips.length} unique video{distinctClips.length === 1 ? "" : "s"} ·{" "}
            {formatCents(earningsAgg._sum.amountCents ?? 0)} to creators
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-h5">Which platforms</h2>
        <PlatformDonut slices={platforms} />
      </section>

      {/* Where, and who: the creators' countries on a map, and the creators themselves. */}
      <section className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <h2 className="text-h5">Where the creators are</h2>
            <p className="text-sm text-muted-foreground">
              Views {WINDOW_LABEL[key]} by the country each creator listed.
            </p>
          </div>
          <WorldMap
            countries={byCountry.countries}
            unknownViews={byCountry.unknownViews}
            unknownCreators={byCountry.unknownCreators}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <h2 className="text-h5">Top creators</h2>
            <p className="text-sm text-muted-foreground">By views {WINDOW_LABEL[key]}.</p>
          </div>
          {topCreatorsByViews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No approved views in this window yet.</p>
          ) : (
            <ol className="flex flex-col divide-y">
              {topCreatorsByViews.map((c, i) => (
                <li key={c.userId} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="w-5 text-right text-sm text-muted-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <CreatorAvatar
                    displayName={c.displayName}
                    avatarUrl={c.avatarUrl}
                    className="size-7 text-[10px]"
                  />
                  <Link
                    href={`/admin/creators/${c.userId}`}
                    className="min-w-0 flex-1 truncate text-sm font-medium underline-offset-4 hover:underline"
                  >
                    {c.displayName}
                  </Link>
                  <span className="text-sm tabular-nums">{formatViewsCompact(c.views)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* The chart, its conclusion above it. */}
      <section className="flex flex-col gap-4">
        <p className="text-lg font-medium text-balance">
          {peak ?? `No approved views ${WINDOW_LABEL[key]} yet.`}
        </p>
        <LineChart
          minimal
          points={timeSeries.views}
          format="views"
          emptyMessage="Views draw here once a submission in this range is approved."
        />
      </section>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-h5">When creators post</h2>
          <p className="text-sm text-muted-foreground">
            By hour and weekday{key === "all" ? ", last 90 days" : ` ${WINDOW_LABEL[key]}`}.
          </p>
        </div>
        <ActivityHeatmap grid={heatmap} unit="posts" />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-h5">Top 10 videos</h2>
        <TopVideosList videos={topVideos} showCampaign={false} />
      </section>

      <section id="roster" className="flex flex-col gap-4 scroll-mt-6">
        <div>
          <h2 className="text-h5">Creators on this campaign</h2>
        </div>
        {rosterRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody approved yet.</p>
        ) : (
          <ol className="flex flex-col divide-y rounded-xl border">
            {rosterRows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/admin/creators/${r.id}`}
                  className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <CreatorAvatar displayName={r.displayName} avatarUrl={r.avatarUrl} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{r.displayName}</span>
                      <RankBadge rank={r.tier} />
                      <span className="text-xs text-muted-foreground tabular-nums">
                        Virality {r.virality}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
