import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CampaignAdminNav } from "@/components/campaigns/campaign-admin-nav";
import { OffersEditor, type OfferRow } from "@/components/campaigns/offers-editor";
import { TrialEditor } from "@/components/campaigns/trial-editor";
import {
  CampaignCreatorsPay,
  type CreatorPayRow,
} from "@/components/campaigns/campaign-creators-pay";
import { PAY_MODEL_LABELS } from "@/lib/campaign";
import { formatCents } from "@/lib/money";
import { describePay } from "@/lib/pay-structure";
import { creatorTrial } from "@/lib/trial-server";

export const dynamic = "force-dynamic";

/**
 * Pay and trial for one campaign.
 *
 * Three things that only make sense together: the offer ladder (the pay
 * range), who is on which rung, and the trial new creators start on. The
 * pass/fail decision lives beside the ladder because passing someone means
 * choosing the rung they land on.
 */
export default async function CampaignPayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    select: {
      id: true,
      brandName: true,
      logoUrl: true,
      payModel: true,
      cpmCents: true,
      basePayCents: true,
      tiers: { select: { minViews: true, payoutCents: true } },
      offers: {
        where: { archivedAt: null },
        orderBy: { rank: "asc" },
        select: {
          id: true,
          label: true,
          rank: true,
          payModel: true,
          cpmCents: true,
          basePayCents: true,
          tiers: { select: { minViews: true, payoutCents: true }, orderBy: { minViews: "asc" } },
          _count: { select: { enrollments: true } },
        },
      },
      trial: {
        select: {
          maxDays: true,
          maxVideos: true,
          requiredVideos: true,
          requiredViews: true,
          requiredPlatforms: true,
          payModel: true,
          cpmCents: true,
          basePayCents: true,
          passToOfferId: true,
        },
      },
      enrollments: {
        where: { status: "APPROVED" },
        orderBy: { appliedAt: "asc" },
        select: {
          userId: true,
          offerId: true,
          trialState: true,
          trialEndsAt: true,
          user: { select: { displayName: true, email: true } },
        },
      },
    },
  });
  if (!campaign) notFound();

  const offers: OfferRow[] = campaign.offers.map((offer) => ({
    id: offer.id,
    label: offer.label,
    rank: offer.rank,
    payModel: offer.payModel,
    cpmCents: offer.cpmCents,
    basePayCents: offer.basePayCents,
    tiers: offer.tiers,
    creatorCount: offer._count.enrollments,
  }));

  // One read per creator on trial. Only those actually on one, so a
  // campaign without a trial costs nothing extra.
  const creators: CreatorPayRow[] = await Promise.all(
    campaign.enrollments.map(async (enrollment) => {
      const onTrial = enrollment.trialState !== "NONE";
      const trial = onTrial ? await creatorTrial(id, enrollment.userId) : null;
      return {
        userId: enrollment.userId,
        displayName: enrollment.user.displayName,
        email: enrollment.user.email,
        offerId: enrollment.offerId,
        trialState: enrollment.trialState,
        trialProgress: trial?.evaluation.summary ?? null,
        trialEndsAt: enrollment.trialEndsAt?.toISOString() ?? null,
      };
    }),
  );

  const liveTrialCount = creators.filter(
    (creator) => creator.trialState === "IN_TRIAL" || creator.trialState === "PENDING_REVIEW",
  ).length;

  const campaignDefault = describePay(
    {
      payModel: campaign.payModel,
      cpmCents: campaign.cpmCents,
      basePayCents: campaign.basePayCents,
      tiers: campaign.tiers,
    },
    formatCents,
  );

  return (
    <main className="flex flex-col gap-8 p-6">
      <header className="flex flex-col gap-4">
        <BrandBadge brandName={campaign.brandName} logoUrl={campaign.logoUrl} />
        <CampaignAdminNav campaignId={campaign.id} active="pay" />
      </header>

      <section className="flex flex-col gap-1 rounded-lg border p-4">
        <p className="text-overline text-muted-foreground">Campaign default</p>
        <p className="text-sm">
          <span className="font-medium">{PAY_MODEL_LABELS[campaign.payModel]}</span> —{" "}
          {campaignDefault}
        </p>
      </section>

      <OffersEditor campaignId={campaign.id} offers={offers} />

      <TrialEditor
        campaignId={campaign.id}
        trial={campaign.trial}
        offers={offers.map((offer) => ({ id: offer.id, label: offer.label, rank: offer.rank }))}
        liveTrialCount={liveTrialCount}
      />

      <CampaignCreatorsPay
        campaignId={campaign.id}
        creators={creators}
        offers={offers.map((offer) => ({ id: offer.id, label: offer.label, rank: offer.rank }))}
        defaultPassOfferId={campaign.trial?.passToOfferId ?? null}
      />
    </main>
  );
}
