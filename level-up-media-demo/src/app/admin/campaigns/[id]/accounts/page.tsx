import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CampaignAdminNav } from "@/components/campaigns/campaign-admin-nav";
import { CreatorAccountCards } from "@/components/accounts/creator-account-cards";
import { getStandingsForUsers } from "@/lib/creator-progress";

export const dynamic = "force-dynamic";

export default async function CampaignAccountsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, brandName: true, logoUrl: true },
  });
  if (!campaign) notFound();

  const accounts = await prisma.linkedAccount.findMany({
    where: { campaignId: id, removedAt: null },
    include: {
      user: {
        select: {
          id: true,
          displayName: true,
          email: true,
          avatarUrl: true,
          ugcExperience: true,
          viewsGenerated: true,
        },
      },
      campaign: { select: { brandName: true, logoUrl: true } },
    },
    orderBy: [{ verified: "asc" }, { createdAt: "asc" }],
  });

  const standings = await getStandingsForUsers([...new Set(accounts.map((a) => a.user.id))]);
  const ranks = new Map([...standings].map(([id, s]) => [id, s.rank.rank]));

  return (
    <div className="flex flex-col gap-8">
      <CampaignAdminNav campaignId={id} active="accounts" />

      <div className="flex flex-col gap-1">
        <BrandBadge
          logoUrl={campaign.logoUrl}
          brandName={campaign.brandName}
          className="text-h3"
          imageClassName="size-10"
        />
        <p className="text-muted-foreground">
          Verify that a creator actually owns the accounts they linked for this
          campaign. Click a platform mark to open the profile.
        </p>
      </div>

      <CreatorAccountCards
        accounts={accounts}
        ranks={ranks}
        showCampaign={false}
        emptyMessage="Once an approved creator links an account for this campaign it shows up here for verification."
      />
    </div>
  );
}
