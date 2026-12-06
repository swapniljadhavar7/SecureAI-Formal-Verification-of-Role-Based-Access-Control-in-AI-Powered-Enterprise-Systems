import Link from "next/link";
import { notFound } from "next/navigation";
import { Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CampaignAdminNav } from "@/components/campaigns/campaign-admin-nav";
import { CpmBadge } from "@/components/campaigns/cpm-badge";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { ClearFiltersAction, EmptyState } from "@/components/ui/empty-state";
import { ListSearch } from "@/components/ui/list-search";
import { SortSelect } from "@/components/ui/sort-select";
import { getCampaignPerformance } from "@/lib/campaign-performance-server";
import { CPM_BAD_FROM_CENTS, CPM_GOOD_BELOW_CENTS } from "@/lib/campaign-performance";
import { matchesSearch, parseSearch } from "@/lib/list-search";
import { formatCents } from "@/lib/money";
import { formatViewsCompact } from "@/lib/insights";
import { compareBy, parseSort } from "@/lib/sort";
import { formatAppDate } from "@/lib/timezone";

export const dynamic = "force-dynamic";

const SORT_OPTIONS = [
  { value: "views-desc", label: "Most views" },
  { value: "cpm-desc", label: "Most expensive CPM" },
  { value: "cpm-asc", label: "Cheapest CPM" },
  { value: "videos-desc", label: "Most videos" },
  { value: "earned-desc", label: "Most earned" },
  { value: "lastPosted-desc", label: "Posted most recently" },
];

/**
 * Who on this campaign is posting, what their views cost, and who hasn't
 * posted yet. A video is counted once however many platforms it went out
 * on; see lib/campaign-performance.ts for every figure.
 */
export default async function CampaignCreatorsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sort?: string; q?: string }>;
}) {
  const { id } = await params;
  const { sort: sortRaw, q: qRaw } = await searchParams;
  const q = parseSearch(qRaw);
  const sort = parseSort(sortRaw, ["views", "cpm", "videos", "earned", "lastPosted"] as const, {
    field: "views",
    dir: "desc",
  });

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, brandName: true, logoUrl: true },
  });
  if (!campaign) notFound();

  const { totals, posting, notPosted } = await getCampaignPerformance(id);
  const match = (c: { displayName: string; email: string }) =>
    matchesSearch(q, c.displayName, c.email);
  const rows = posting
    .filter((p) => match(p.creator))
    .sort(
      compareBy((p) => {
        switch (sort.field) {
          case "cpm":
            return p.cpmCents;
          case "videos":
            return p.videos;
          case "earned":
            return p.earnedCents;
          case "lastPosted":
            return p.lastPostedAt;
          default:
            return p.views;
        }
      }, sort.dir),
    );
  const waiting = notPosted.filter((n) => match(n.creator));
  const nothingAtAll = posting.length === 0 && notPosted.length === 0;

  return (
    <div className="flex flex-col gap-8">
      <CampaignAdminNav campaignId={id} active="creators" />

      <div className="flex flex-col gap-1">
        <BrandBadge
          logoUrl={campaign.logoUrl}
          brandName={campaign.brandName}
          className="text-h3"
          imageClassName="size-10"
        />
        <p className="text-muted-foreground">
          Who&rsquo;s posting, what their views cost, and who hasn&rsquo;t started. A video counts
          once however many platforms it went out on.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="Unique videos" value={totals.videos.toLocaleString("en-US")}>
          {totals.approvedVideos} approved
        </Tile>
        <Tile label="Views" value={formatViewsCompact(totals.views)}>
          on approved videos
        </Tile>
        <Tile
          label="Avg views / video"
          value={totals.avgViews === null ? "--" : formatViewsCompact(totals.avgViews)}
        />
        <Tile label="Earned by creators" value={formatCents(totals.earnedCents)} />
        <Tile
          label="Effective CPM"
          value={<CpmBadge cpmCents={totals.cpmCents} className="text-sm" />}
        >
          per 1,000 views
        </Tile>
        <Tile
          label="Posting"
          value={`${totals.creatorsPosting} / ${totals.creatorsPosting + totals.creatorsNotPosted}`}
        >
          {totals.creatorsNotPosted} not started
        </Tile>
      </section>

      <p className="text-sm text-muted-foreground text-pretty">
        Effective CPM is what a creator has earned on this campaign for every 1,000 views their
        approved videos have now. Under {formatCents(CPM_GOOD_BELOW_CENTS)} is good value,{" "}
        {formatCents(CPM_GOOD_BELOW_CENTS)}&ndash;{formatCents(CPM_BAD_FROM_CENTS)} fair,{" "}
        {formatCents(CPM_BAD_FROM_CENTS)} and over expensive.
      </p>

      {nothingAtAll ? (
        <EmptyState
          icon={Users}
          title="Nobody on this campaign yet"
          description="Approved creators show here, split into who's posting and who hasn't started."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ListSearch placeholder="Name or email" label="Search creators on this campaign" />
            <SortSelect options={SORT_OPTIONS} defaultValue="views-desc" />
          </div>

          <section className="flex flex-col gap-4">
            <h2 className="text-h4">Posting ({rows.length})</h2>
            {rows.length === 0 ? (
              q ? (
                <EmptyState
                  kind="no-results"
                  title={`Nobody posting matches “${q}”`}
                  description="Search covers names and emails."
                  action={<ClearFiltersAction href={`/admin/campaigns/${id}/creators`} />}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nobody has posted for this campaign yet.
                </p>
              )
            ) : (
              <div className="overflow-x-auto rounded-xl bg-card shadow-card ring-1 ring-foreground/10">
                <table className="w-full min-w-[44rem] text-sm">
                  <thead className="border-b text-left text-xs tracking-wide text-muted-foreground uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Creator</th>
                      <th className="px-4 py-3 text-right font-medium">Videos</th>
                      <th className="px-4 py-3 text-right font-medium">Views</th>
                      <th className="px-4 py-3 text-right font-medium">Avg / video</th>
                      <th className="px-4 py-3 text-right font-medium">Earned</th>
                      <th className="px-4 py-3 text-right font-medium">CPM</th>
                      <th className="px-4 py-3 text-right font-medium">Last posted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.map((p) => (
                      <tr key={p.creator.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/campaigns/${id}/creators/${p.creator.id}`}
                            className="flex items-center gap-3"
                          >
                            <CreatorAvatar
                              displayName={p.creator.displayName}
                              avatarUrl={p.creator.avatarUrl}
                              className="size-8 text-xs"
                            />
                            <span className="flex min-w-0 flex-col">
                              <span className="truncate font-medium hover:underline">
                                {p.creator.displayName}
                              </span>
                              <span className="truncate text-xs text-muted-foreground">
                                {p.creator.email}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {p.videos}
                          {p.pendingVideos > 0 && (
                            <span className="block text-xs text-muted-foreground">
                              {p.pendingVideos} pending
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {p.views.toLocaleString("en-US")}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {p.avgViews === null ? "--" : formatViewsCompact(p.avgViews)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatCents(p.earnedCents)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <CpmBadge cpmCents={p.cpmCents} />
                        </td>
                        <td className="px-4 py-3 text-right text-muted-foreground tabular-nums">
                          {p.lastPostedAt
                            ? formatAppDate(p.lastPostedAt, { month: "short", day: "numeric" })
                            : "--"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4">
            <div>
              <h2 className="text-h4">Not posted yet ({waiting.length})</h2>
              <p className="text-sm text-muted-foreground">
                Approved onto the campaign with no video so far, longest waiting first.
              </p>
            </div>
            {waiting.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {q ? `Nobody waiting matches “${q}”.` : "Everyone approved has posted."}
              </p>
            ) : (
              <ul className="flex flex-col divide-y rounded-xl border">
                {waiting.map((n) => (
                  <li key={n.creator.id}>
                    <Link
                      href={`/admin/creators/${n.creator.id}`}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                    >
                      <CreatorAvatar
                        displayName={n.creator.displayName}
                        avatarUrl={n.creator.avatarUrl}
                        className="size-8 text-xs"
                      />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{n.creator.displayName}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {n.creator.email}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {n.approvedAt
                          ? `approved ${formatAppDate(n.approvedAt, { month: "short", day: "numeric" })}`
                          : "approved"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Tile({
  label,
  value,
  children,
}: {
  label: string;
  value: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-card p-4 shadow-card ring-1 ring-foreground/10">
      <span className="text-overline text-muted-foreground">{label}</span>
      <span className="text-h4 tabular-nums">{value}</span>
      {children && <span className="text-xs text-muted-foreground">{children}</span>}
    </div>
  );
}
