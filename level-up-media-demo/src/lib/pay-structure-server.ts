import { prisma } from "@/lib/prisma";
import {
  offerStructure,
  paysViewBonuses,
  resolvePayStructure,
  type PayStructure,
  type PayTier,
  type ResolvedPay,
} from "@/lib/pay-structure";
import { isPaidAsTrial } from "@/lib/trial";
import type { PayModel } from "@/generated/prisma/client";

/**
 * Which pay structure a given creator is on for a given campaign.
 *
 * One read, one answer, called from the one place money is computed. The
 * alternative -- letting each call site decide whether to look at the offer
 * or the trial -- is how two creators on the same campaign end up paid by
 * two different rules depending on which code path approved their video.
 */

type RateFields = { payModel: PayModel; cpmCents: number | null; basePayCents: number | null };

function tiersOf(rows: { minViews: number; payoutCents: number }[]): PayTier[] {
  return rows.map((row) => ({ minViews: row.minViews, payoutCents: row.payoutCents }));
}

export type CreatorPay = ResolvedPay & {
  /** The offer they are on, for display and for the audit trail. */
  offer: { id: string; label: string; rank: number } | null;
  /** Null when the campaign has no trial. */
  trialState: string;
};

/**
 * Resolves the structure, reading only what it needs.
 *
 * Tiers are fetched for whichever structure actually wins, and only when
 * that structure pays from them -- a CPM offer never loads a tier table.
 */
export async function resolveCreatorPay(campaignId: string, userId: string): Promise<CreatorPay> {
  const [campaign, enrollment, trial] = await Promise.all([
    prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { payModel: true, cpmCents: true, basePayCents: true },
    }),
    prisma.campaignEnrollment.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
      select: {
        trialState: true,
        offer: {
          select: {
            id: true,
            label: true,
            rank: true,
            payModel: true,
            cpmCents: true,
            basePayCents: true,
          },
        },
      },
    }),
    prisma.campaignTrial.findUnique({
      where: { campaignId },
      select: {
        id: true,
        payModel: true,
        cpmCents: true,
        basePayCents: true,
      },
    }),
  ]);

  // A campaign that vanished mid-flight pays nothing rather than throwing
  // inside a sync that is processing other creators' videos too.
  if (!campaign) {
    return {
      structure: {
        payModel: "CPM_LINEAR",
        cpmCents: null,
        basePayCents: null,
        tiers: [],
      },
      source: "campaign",
      offer: null,
      trialState: "NONE",
    };
  }

  const trialState = enrollment?.trialState ?? "NONE";
  const inTrial = isPaidAsTrial(trialState);

  // Only load the tier tables that could decide this payout.
  const needCampaignTiers =
    paysViewBonuses(campaign.payModel) ||
    (enrollment?.offer != null && paysViewBonuses(enrollment.offer.payModel)) ||
    (inTrial && trial != null && paysViewBonuses(trial.payModel));

  const [campaignTiers, offerTiers, trialTiers] = await Promise.all([
    needCampaignTiers
      ? prisma.campaignPayoutTier.findMany({
          where: { campaignId },
          select: { minViews: true, payoutCents: true },
        })
      : Promise.resolve([]),
    enrollment?.offer != null && paysViewBonuses(enrollment.offer.payModel)
      ? prisma.campaignOfferTier.findMany({
          where: { offerId: enrollment.offer.id },
          select: { minViews: true, payoutCents: true },
        })
      : Promise.resolve([]),
    inTrial && trial != null && paysViewBonuses(trial.payModel)
      ? prisma.campaignTrialTier.findMany({
          where: { trialId: trial.id },
          select: { minViews: true, payoutCents: true },
        })
      : Promise.resolve([]),
  ]);

  const campaignStructure: PayStructure = {
    payModel: campaign.payModel,
    cpmCents: campaign.cpmCents,
    basePayCents: campaign.basePayCents,
    tiers: tiersOf(campaignTiers),
  };

  const resolved = resolvePayStructure({
    campaign: campaignStructure,
    offer: enrollment?.offer
      ? offerStructure(enrollment.offer, tiersOf(offerTiers), campaignStructure.tiers)
      : null,
    trial: trial
      ? {
          payModel: trial.payModel,
          cpmCents: trial.cpmCents,
          basePayCents: trial.basePayCents,
          // A trial's bonuses are its own. Inheriting the campaign's would
          // quietly pay full-rate bonuses on trial work.
          tiers: tiersOf(trialTiers),
        }
      : null,
    inTrial,
  });

  return {
    ...resolved,
    offer: enrollment?.offer
      ? { id: enrollment.offer.id, label: enrollment.offer.label, rank: enrollment.offer.rank }
      : null,
    trialState,
  };
}

/** Every offer on a campaign, best first. Archived ones are left out. */
export async function listOffers(campaignId: string) {
  return prisma.campaignOffer.findMany({
    where: { campaignId, archivedAt: null },
    orderBy: { rank: "asc" },
    include: { tiers: { orderBy: { minViews: "asc" } } },
  });
}

/**
 * The structure an offer represents, with the campaign's tiers filled in
 * where the offer has none. For showing an offer before anyone is on it.
 */
export async function offerPayStructure(offerId: string): Promise<PayStructure | null> {
  const offer = await prisma.campaignOffer.findUnique({
    where: { id: offerId },
    select: {
      campaignId: true,
      payModel: true,
      cpmCents: true,
      basePayCents: true,
      tiers: { select: { minViews: true, payoutCents: true } },
    },
  });
  if (!offer) return null;

  const campaignTiers =
    offer.tiers.length === 0 && paysViewBonuses(offer.payModel)
      ? await prisma.campaignPayoutTier.findMany({
          where: { campaignId: offer.campaignId },
          select: { minViews: true, payoutCents: true },
        })
      : [];

  return offerStructure(offer as RateFields, tiersOf(offer.tiers), tiersOf(campaignTiers));
}

/**
 * Keeps the two end offers in step with a campaign's pay range.
 *
 * The campaign's own rate is the bottom of the range and `topCents` is the
 * top, so an admin enters one number rather than two and there is no second
 * copy of the floor to fall out of step. Setting it generates offer A (the
 * top) and offer B (the bottom); ranks 3 and up are left alone, because
 * those are the middle rungs an admin added by hand.
 *
 * Clearing the top does NOT delete the offers. Creators may already be on
 * them, and silently moving someone's pay because a field was blanked is
 * worse than leaving a ladder an admin can archive deliberately.
 *
 * Which dimension the ladder moves follows the pay model: the CPM on a CPM
 * campaign, the per-video guarantee on either base-pay model. A campaign's
 * view bonuses are never interpolated -- those are milestones the brand
 * published, not a rate to slide between two rungs.
 */
export async function syncRangeOffers(input: {
  campaignId: string;
  payModel: PayModel;
  cpmCents: number | null;
  basePayCents: number | null;
  topCents: number | null | undefined;
}): Promise<void> {
  const { campaignId, payModel, topCents } = input;
  if (topCents === null || topCents === undefined) return;

  const varies: "cpm" | "base" = payModel === "CPM_LINEAR" ? "cpm" : "base";
  const bottom = varies === "cpm" ? input.cpmCents : input.basePayCents;
  // A top at or below the floor is not a range. Nothing to generate, and
  // nothing to complain about either -- the single rate still stands.
  if (bottom === null || topCents <= bottom) return;

  const rungs = [
    { rank: 1, label: "A", rate: topCents },
    { rank: 2, label: "B", rate: bottom },
  ];

  for (const rung of rungs) {
    const rates =
      varies === "cpm"
        ? { cpmCents: rung.rate, basePayCents: input.basePayCents }
        : { cpmCents: input.cpmCents, basePayCents: rung.rate };
    await prisma.campaignOffer.upsert({
      where: { campaignId_rank: { campaignId, rank: rung.rank } },
      create: { campaignId, rank: rung.rank, label: rung.label, payModel, ...rates },
      // The label is not overwritten: an admin may have renamed A to
      // "Founding creator", and the range only owns the money.
      update: { payModel, archivedAt: null, ...rates },
    });
  }
}
