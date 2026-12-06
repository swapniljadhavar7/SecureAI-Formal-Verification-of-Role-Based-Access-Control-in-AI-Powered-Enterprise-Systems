"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { formatCents } from "@/lib/money";
import { requireAdmin } from "@/lib/session";
import { notify } from "@/lib/notifications";
import { hasBasePay, hasCpm, rangeTopCents } from "@/lib/pay-structure";
import { runAction, UserFacingError, type ActionResult } from "@/lib/action-result";
import type { PayModel } from "@/generated/prisma/client";

/**
 * The offer ladder on a campaign: A, B, C, D, best first.
 *
 * An offer is a whole pay structure rather than a discount, because the
 * difference between two creators on one campaign is usually a dollar
 * amount -- $20 a video against $15 -- and sometimes a different shape
 * entirely. `rank` is what makes it a ladder; the label is whatever the
 * team calls it.
 */

export type OfferInput = {
  campaignId: string;
  offerId?: string | null;
  label: string;
  rank: number;
  payModel: PayModel;
  cpmCents?: number | null;
  basePayCents?: number | null;
  tiers?: { minViews: number; payoutCents: number }[];
};

/** A structure that cannot pay is a configuration error, not a $0 offer. */
function validateRates(input: OfferInput): void {
  if (hasBasePay(input.payModel) && !(input.basePayCents && input.basePayCents > 0)) {
    throw new UserFacingError("This pay model needs a per-video amount above $0");
  }
  if (hasCpm(input.payModel) && !(input.cpmCents && input.cpmCents > 0)) {
    throw new UserFacingError("This pay model needs a CPM rate above $0");
  }
}

/**
 * An offer may not pay outside the range the campaign advertises.
 *
 * The campaign's rate and its range top are what a creator reads on the
 * card before applying, and the offer is what actually pays them. Letting
 * an offer sit outside that span is how a campaign comes to promise
 * "$15-$20/vid" and pay someone $12 -- a broken promise that no screen
 * would show as wrong, because each half is internally consistent.
 *
 * Checked only against the end the campaign has actually stated. A
 * campaign with no range top constrains nothing above its own rate, which
 * is the pre-range behaviour and still the common case.
 */
async function validateWithinCampaignRange(input: OfferInput): Promise<void> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: input.campaignId },
    select: {
      payModel: true,
      cpmCents: true,
      basePayCents: true,
      basePayMaxCents: true,
      cpmCentsMax: true,
    },
  });
  if (!campaign) throw new UserFacingError("That campaign no longer exists");
  // Units only compare within a model. An offer deliberately shaped
  // differently from the campaign -- a flat rung on a CPM campaign -- has
  // no range to sit inside, and comparing cents-per-video against
  // cents-per-thousand-views would reject it for failing a test that does
  // not apply.
  if (campaign.payModel !== input.payModel) return;

  const varies = input.payModel === "CPM_LINEAR" ? "CPM rate" : "per-video amount";
  const offerCents = (input.payModel === "CPM_LINEAR" ? input.cpmCents : input.basePayCents) ?? 0;
  const bottom = (input.payModel === "CPM_LINEAR" ? campaign.cpmCents : campaign.basePayCents) ?? 0;
  const top = rangeTopCents(campaign);

  if (offerCents < bottom) {
    throw new UserFacingError(
      `This campaign advertises ${varies}s from ${formatCents(bottom)}. Lower the campaign's own rate first, or raise this offer.`,
    );
  }
  if (top !== null && offerCents > top) {
    throw new UserFacingError(
      `This campaign advertises ${varies}s up to ${formatCents(top)}. Raise the campaign's range first, or lower this offer.`,
    );
  }
}

export async function saveOffer(input: OfferInput): Promise<ActionResult<{ id: string }>> {
  return runAction(
    {
      kind: "ADMIN",
      action: "offer.save",
      targetType: "Campaign",
      targetId: input.campaignId,
      success: "Saved a campaign offer",
    },
    async () => {
      await requireAdmin();

      const label = input.label.trim();
      if (label.length === 0) throw new UserFacingError("Give the offer a name");
      if (input.rank < 1) throw new UserFacingError("Rank 1 is the best offer; it can't go lower");
      validateRates(input);
      await validateWithinCampaignRange(input);

      const clash = await prisma.campaignOffer.findFirst({
        where: {
          campaignId: input.campaignId,
          rank: input.rank,
          ...(input.offerId ? { id: { not: input.offerId } } : {}),
        },
        select: { label: true },
      });
      if (clash) {
        throw new UserFacingError(
          `Rank ${input.rank} is already "${clash.label}" on this campaign`,
        );
      }

      const data = {
        label,
        rank: input.rank,
        payModel: input.payModel,
        cpmCents: input.cpmCents ?? null,
        basePayCents: input.basePayCents ?? null,
      };

      const offer = input.offerId
        ? await prisma.campaignOffer.update({
            where: { id: input.offerId },
            data,
            select: { id: true },
          })
        : await prisma.campaignOffer.create({
            data: { campaignId: input.campaignId, ...data },
            select: { id: true },
          });

      if (input.tiers) {
        await prisma.$transaction([
          prisma.campaignOfferTier.deleteMany({ where: { offerId: offer.id } }),
          prisma.campaignOfferTier.createMany({
            data: input.tiers.map((tier) => ({ ...tier, offerId: offer.id })),
          }),
        ]);
      }

      revalidatePath(`/admin/campaigns/${input.campaignId}`);
      return offer;
    },
  );
}

/**
 * Hides an offer without deleting it.
 *
 * Archived rather than removed because enrollments point at it, and an
 * enrollment on a deleted offer would lose the terms it was paid on.
 */
export async function archiveOffer(offerId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "ADMIN",
      action: "offer.archive",
      targetType: "CampaignOffer",
      targetId: offerId,
      success: "Archived a campaign offer",
    },
    async () => {
      await requireAdmin();
      const offer = await prisma.campaignOffer.findUnique({
        where: { id: offerId },
        select: { campaignId: true, label: true, _count: { select: { enrollments: true } } },
      });
      if (!offer) throw new UserFacingError("That offer no longer exists");
      if (offer._count.enrollments > 0) {
        throw new UserFacingError(
          `${offer._count.enrollments} creator${offer._count.enrollments === 1 ? " is" : "s are"} on "${offer.label}". Move them to another offer first.`,
        );
      }
      await prisma.campaignOffer.update({
        where: { id: offerId },
        data: { archivedAt: new Date() },
      });
      revalidatePath(`/admin/campaigns/${offer.campaignId}`);
    },
  );
}

/**
 * Puts a creator on an offer, which is how two people on one campaign come
 * to be paid differently.
 *
 * Only changes what they earn from here on. Past earnings keep the offer
 * that priced them (Earning.paidOfferId), so moving someone up does not
 * retroactively raise work already paid for.
 */
export async function assignOffer(input: {
  campaignId: string;
  userId: string;
  offerId: string | null;
}): Promise<ActionResult> {
  return runAction(
    {
      kind: "ADMIN",
      action: "offer.assign",
      targetType: "User",
      targetId: input.userId,
      success: "Changed a creator's offer",
      context: { campaignId: input.campaignId, offerId: input.offerId },
    },
    async () => {
      await requireAdmin();

      if (input.offerId) {
        const offer = await prisma.campaignOffer.findFirst({
          where: { id: input.offerId, campaignId: input.campaignId },
          select: { id: true, archivedAt: true },
        });
        if (!offer) throw new UserFacingError("That offer isn't on this campaign");
        if (offer.archivedAt) throw new UserFacingError("That offer is archived");
      }

      const moved = await prisma.campaignEnrollment.updateMany({
        where: { campaignId: input.campaignId, userId: input.userId },
        data: { offerId: input.offerId },
      });
      if (moved.count === 0) throw new UserFacingError("That creator isn't on this campaign");

      const campaign = await prisma.campaign.findUnique({
        where: { id: input.campaignId },
        select: { brandName: true },
      });

      // Pay changing is something a creator should be told about rather
      // than discover in a balance.
      notify(
        input.userId,
        "RATE_CHANGED",
        `Your rate on ${campaign?.brandName ?? "a campaign"} has changed. Open the campaign to see the new terms -- you may need to sign an updated agreement.`,
        `/creator/campaigns/${input.campaignId}`,
      );

      revalidatePath(`/admin/campaigns/${input.campaignId}`);
      revalidatePath(`/creator/campaigns/${input.campaignId}`);
    },
  );
}
