import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { updateCampaign } from "@/actions/campaigns";
import { CampaignForm } from "@/components/campaigns/campaign-form";
import { DeleteCampaignButton } from "@/components/campaigns/delete-campaign-button";
import { CampaignAdminNav } from "@/components/campaigns/campaign-admin-nav";

export const dynamic = "force-dynamic";

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      tiers: true,
      socialLinks: true,
      contentExamples: { orderBy: { sortOrder: "asc" } },
      // Only to show the top of the pay range back; the ladder itself is
      // edited on the Pay & trial tab.
      trial: {
        select: {
          maxDays: true,
          maxVideos: true,
          requiredVideos: true,
          requiredViews: true,
          payModel: true,
          cpmCents: true,
          basePayCents: true,
        },
      },
      offers: {
        where: { archivedAt: null },
        orderBy: { rank: "asc" },
        select: {
          rank: true,
          cpmCents: true,
          basePayCents: true,
        },
      },
    },
  });

  if (!campaign) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-8">
      <CampaignAdminNav campaignId={campaign.id} active="edit" />

      <div className="flex items-center justify-between">
        <h1 className="text-h3">{campaign.brandName}</h1>
        <DeleteCampaignButton campaignId={campaign.id} />
      </div>

      <CampaignForm
        action={updateCampaign.bind(null, campaign.id)}
        campaign={campaign}
        submitLabel="Save changes"
      />
    </div>
  );
}
