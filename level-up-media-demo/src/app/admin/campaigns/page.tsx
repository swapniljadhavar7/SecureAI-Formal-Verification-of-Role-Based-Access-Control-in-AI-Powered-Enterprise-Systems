import Link from "next/link";
import { Megaphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { ClearFiltersAction, EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { SortSelect } from "@/components/ui/sort-select";
import { CAMPAIGN_STATUS_LABELS, getPayRateLabel } from "@/lib/campaign";
import { parseSort } from "@/lib/sort";
import { ListSearch } from "@/components/ui/list-search";
import { parseSearch, textMatch } from "@/lib/list-search";

export const dynamic = "force-dynamic";

const STATUS_BADGE_VARIANT: Record<string, "success" | "secondary" | "warning" | "outline"> = {
  ACTIVE: "success",
  DRAFT: "secondary",
  PAUSED: "warning",
  ENDED: "outline",
};

const SORT_OPTIONS = [
  { value: "createdAt-desc", label: "Newest first" },
  { value: "createdAt-asc", label: "Oldest first" },
  { value: "brandName-asc", label: "Brand A–Z" },
  { value: "status-asc", label: "By status" },
  { value: "budgetCents-desc", label: "Largest budget" },
];

export default async function AdminCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; q?: string }>;
}) {
  const { sort: sortRaw, q: qRaw } = await searchParams;
  const q = parseSearch(qRaw);
  const sort = parseSort(sortRaw, ["createdAt", "brandName", "status", "budgetCents"] as const, {
    field: "createdAt",
    dir: "desc",
  });

  const campaigns = await prisma.campaign.findMany({
    where: {
      ...(q ? { OR: [{ brandName: textMatch(q) }, { description: textMatch(q) }] } : {}),
    },
    orderBy: { [sort.field]: sort.dir },
    include: {
      tiers: true,
      offers: {
        where: { archivedAt: null },
        orderBy: { rank: "asc" },
        select: {
          rank: true,
          payModel: true,
          cpmCents: true,
          basePayCents: true,
          tiers: { select: { minViews: true, payoutCents: true } },
        },
      },

      contentExamples: { orderBy: { sortOrder: "asc" } },
      _count: { select: { enrollments: { where: { status: "APPROVED" } } } },
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h3">Campaigns</h1>
          <p className="text-muted-foreground">Create and manage brand campaigns.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ListSearch placeholder="Brand or description" label="Search campaigns" />
          <SortSelect options={SORT_OPTIONS} defaultValue="createdAt-desc" />
          <Button nativeButton={false} render={<Link href="/admin/campaigns/new" />}>
            New campaign
          </Button>
        </div>
      </div>

      {campaigns.length === 0 && q ? (
        <EmptyState
          kind="no-results"
          title={`No campaigns match “${q}”`}
          description="Search covers brand names and campaign descriptions."
          action={<ClearFiltersAction href="/admin/campaigns" />}
        />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No campaigns yet"
          description="A campaign is a brand's deal: the pay rate, which platforms, how many videos a month. Creators apply to it and their posts get tracked against it."
          action={
            <Button size="sm" nativeButton={false} render={<Link href="/admin/campaigns/new" />}>
              Create the first one
            </Button>
          }
        />
      ) : (
        <div className="stagger-in grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {campaigns.map((campaign) => (
            <CampaignCard
              key={campaign.id}
              href={`/admin/campaigns/${campaign.id}`}
              brandName={campaign.brandName}
              logoUrl={campaign.logoUrl}
              thumbnailUrl={campaign.thumbnailUrl}
              payRateLabel={getPayRateLabel(campaign, campaign.offers)}
              requiredPlatforms={campaign.requiredPlatforms}
              creatorCount={campaign._count.enrollments}
              examples={campaign.contentExamples}
              statusBadge={
                <Badge variant={STATUS_BADGE_VARIANT[campaign.status]}>
                  {CAMPAIGN_STATUS_LABELS[campaign.status]}
                </Badge>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
