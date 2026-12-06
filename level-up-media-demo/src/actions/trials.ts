"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { decideTrial } from "@/lib/trial-server";
import { notify } from "@/lib/notifications";
import { runAction, UserFacingError, type ActionResult } from "@/lib/action-result";
import type { PayModel, Platform } from "@/generated/prisma/client";

/**
 * A campaign's trial, and an admin's decision on one creator.
 *
 * The decision is deliberately an admin-only action with no automatic
 * counterpart anywhere. `trial.ts` can move a creator to "awaiting
 * decision" and that is as far as the system goes on its own.
 */

export async function saveTrial(input: {
  campaignId: string;
  maxDays?: number | null;
  maxVideos?: number | null;
  requiredVideos: number;
  requiredViews: number;
  requiredPlatforms: Platform[];
  payModel: PayModel;
  cpmCents?: number | null;
  basePayCents?: number | null;
  monthlyRetainerCents?: number | null;
  passToOfferId?: string | null;
  tiers?: { minViews: number; payoutCents: number }[];
}): Promise<ActionResult<{ id: string }>> {
  return runAction(
    {
      kind: "ADMIN",
      action: "trial.save",
      targetType: "Campaign",
      targetId: input.campaignId,
      success: "Saved a campaign trial",
    },
    async () => {
      await requireAdmin();

      if (input.requiredVideos < 1) {
        throw new UserFacingError("A trial has to ask for at least one video");
      }
      if (input.maxVideos !== null && input.maxVideos !== undefined) {
        if (input.maxVideos < input.requiredVideos) {
          throw new UserFacingError(
            `The trial allows ${input.maxVideos} videos but asks for ${input.requiredVideos} to pass, so nobody could pass it.`,
          );
        }
      }
      if (input.maxDays !== null && input.maxDays !== undefined && input.maxDays < 1) {
        throw new UserFacingError("A trial deadline has to be at least a day");
      }
      if (input.passToOfferId) {
        const owned = await prisma.campaignOffer.count({
          where: { id: input.passToOfferId, campaignId: input.campaignId },
        });
        if (owned === 0) throw new UserFacingError("That offer isn't on this campaign");
      }

      const data = {
        maxDays: input.maxDays ?? null,
        maxVideos: input.maxVideos ?? null,
        requiredVideos: input.requiredVideos,
        requiredViews: input.requiredViews,
        requiredPlatforms: input.requiredPlatforms,
        payModel: input.payModel,
        cpmCents: input.cpmCents ?? null,
        basePayCents: input.basePayCents ?? null,
        monthlyRetainerCents: input.monthlyRetainerCents ?? null,
        passToOfferId: input.passToOfferId ?? null,
      };

      const trial = await prisma.campaignTrial.upsert({
        where: { campaignId: input.campaignId },
        create: { campaignId: input.campaignId, ...data },
        update: data,
        select: { id: true },
      });

      if (input.tiers) {
        await prisma.$transaction([
          prisma.campaignTrialTier.deleteMany({ where: { trialId: trial.id } }),
          prisma.campaignTrialTier.createMany({
            data: input.tiers.map((tier) => ({ ...tier, trialId: trial.id })),
          }),
        ]);
      }

      revalidatePath(`/admin/campaigns/${input.campaignId}`);
      return trial;
    },
  );
}

/**
 * Removes the trial from a campaign.
 *
 * Refused while anyone is still on it: deleting the terms under a creator
 * mid-trial would leave them in a state whose rules no longer exist, and
 * their pay would silently jump to the campaign default.
 */
export async function removeTrial(campaignId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "ADMIN",
      action: "trial.remove",
      targetType: "Campaign",
      targetId: campaignId,
      success: "Removed a campaign trial",
    },
    async () => {
      await requireAdmin();
      const live = await prisma.campaignEnrollment.count({
        where: { campaignId, trialState: { in: ["IN_TRIAL", "PENDING_REVIEW"] } },
      });
      if (live > 0) {
        throw new UserFacingError(
          `${live} creator${live === 1 ? " is" : "s are"} still on this trial. Decide on them first.`,
        );
      }
      await prisma.campaignTrial.deleteMany({ where: { campaignId } });
      revalidatePath(`/admin/campaigns/${campaignId}`);
    },
  );
}

/**
 * Pass or fail one creator's trial. Admin only, and the only route to
 * either outcome -- hitting the view target does not do this.
 */
export async function decideCreatorTrial(input: {
  campaignId: string;
  userId: string;
  pass: boolean;
  note?: string | null;
  offerId?: string | null;
}): Promise<ActionResult<{ state: string }>> {
  return runAction(
    {
      kind: "ADMIN",
      action: input.pass ? "trial.pass" : "trial.fail",
      targetType: "User",
      targetId: input.userId,
      success: input.pass ? "Passed a creator's trial" : "Ended a creator's trial",
      context: { campaignId: input.campaignId },
    },
    async () => {
      const admin = await requireAdmin();

      if (!input.pass && !(input.note ?? "").trim()) {
        // The creator is told why. Making that mandatory here is the only
        // reliable way it actually happens.
        throw new UserFacingError("Give a reason — the creator is shown it");
      }

      const { state, offerId } = await decideTrial(input, admin.user.id);

      const campaign = await prisma.campaign.findUnique({
        where: { id: input.campaignId },
        select: { brandName: true },
      });
      const brand = campaign?.brandName ?? "the campaign";

      notify(
        input.userId,
        input.pass ? "TRIAL_PASSED" : "TRIAL_ENDED",
        input.pass
          ? `You passed the ${brand} trial. Sign the full agreement on the campaign page to start on the standard rate.`
          : `The ${brand} trial has ended. ${(input.note ?? "").trim()}`,
        `/creator/campaigns/${input.campaignId}`,
      );

      revalidatePath(`/admin/campaigns/${input.campaignId}`);
      revalidatePath(`/creator/campaigns/${input.campaignId}`);
      return { state, offerId: offerId ?? null };
    },
  );
}
