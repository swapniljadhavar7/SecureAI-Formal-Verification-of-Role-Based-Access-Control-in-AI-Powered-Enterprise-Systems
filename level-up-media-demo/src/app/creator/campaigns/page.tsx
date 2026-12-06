import Link from "next/link";
import { Megaphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { ClearFiltersAction, EmptyState } from "@/components/ui/empty-state";
import { ListSearch } from "@/components/ui/list-search";
import { parseSearch, textMatch } from "@/lib/list-search";
import { Button } from "@/components/ui/button";
import { CampaignCardWithModal } from "@/components/campaigns/campaign-card-with-modal";
import { CampaignSortSelect } from "@/components/campaigns/campaign-sort-select";
import { getEstimatedMonthlyPayCents, getPayRateLabel } from "@/lib/campaign";
import { computeMatchPercent } from "@/lib/match";
import { getTopCreatorsByCampaign } from "@/lib/top-creators";

export const dynamic = "force-dynamic";

export default async function CreatorCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; q?: string }>;
}) {
  const { sort, q: qRaw } = await searchParams;
  const q = parseSearch(qRaw);
  const session = await getSession();

  const campaigns = await prisma.campaign.findMany({
    where: {
      status: "ACTIVE",
      ...(q ? { OR: [{ brandName: textMatch(q) }, { description: textMatch(q) }] } : {}),
    },
    orderBy: { createdAt: "desc" },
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

      trial: {
        select: {
          payModel: true,
          cpmCents: true,
          basePayCents: true,
          maxDays: true,
          maxVideos: true,
          requiredVideos: true,
          requiredViews: true,
          tiers: { select: { minViews: true, payoutCents: true } },
        },
      },
      socialLinks: true,
      contentExamples: { orderBy: { sortOrder: "asc" } },
    },
  });
  const campaignIds = campaigns.map((c) => c.id);

  const [enrollments, applicantCounts, topCreatorsByCampaign, creatorProfile] = await Promise.all([
    session?.user
      ? prisma.campaignEnrollment.findMany({ where: { userId: session.user.id } })
      : Promise.resolve([]),
    campaignIds.length > 0
      ? prisma.campaignEnrollment.groupBy({
          by: ["campaignId"],
          _count: { _all: true },
          where: { campaignId: { in: campaignIds } },
        })
      : Promise.resolve([]),
    getTopCreatorsByCampaign(campaignIds),
    session?.user
      ? prisma.user.findUnique({
          where: { id: session.user.id },
          select: { country: true, age: true, gender: true, niches: true },
        })
      : Promise.resolve(null),
  ]);

  const enrollmentByCampaign = new Map(enrollments.map((e) => [e.campaignId, e]));
  const applicantCountByCampaign = new Map(
    applicantCounts.map((a) => [a.campaignId, a._count._all]),
  );

  const sortedCampaigns =
    sort === "pay"
      ? [...campaigns].sort(
          (a, b) => getEstimatedMonthlyPayCents(b) - getEstimatedMonthlyPayCents(a),
        )
      : campaigns;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-h3">Campaigns</h1>
          <p className="text-muted-foreground">Active campaigns you can join right now.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ListSearch placeholder="Search brands" label="Search campaigns" />
          {campaigns.length > 0 && <CampaignSortSelect />}
        </div>
      </div>

      {sortedCampaigns.length === 0 && q ? (
        <EmptyState
          kind="no-results"
          title={`No open campaigns match “${q}”`}
          description="Search covers brand names and what each campaign is about."
          action={<ClearFiltersAction href="/creator/campaigns" label="Show every campaign" />}
        />
      ) : sortedCampaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No open campaigns right now"
          description="New ones appear here the moment a brand opens applications, and you'll get a notification when that happens."
          action={
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/creator/accounts" />}
            >
              Link your accounts meanwhile
            </Button>
          }
        />
      ) : (
        <div className="stagger-in grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sortedCampaigns.map((campaign) => {
            const enrollment = enrollmentByCampaign.get(campaign.id);
            const matchPercent = creatorProfile
              ? computeMatchPercent(creatorProfile, campaign)
              : null;
            return (
              <CampaignCardWithModal
                key={campaign.id}
                campaign={campaign}
                payRateLabel={getPayRateLabel(campaign, campaign.offers)}
                applicantCount={applicantCountByCampaign.get(campaign.id) ?? 0}
                matchPercent={matchPercent}
                topCreators={topCreatorsByCampaign.get(campaign.id) ?? []}
                initialEnrollmentStatus={enrollment?.status ?? null}
                viewerTrialState={enrollment?.trialState ?? null}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
