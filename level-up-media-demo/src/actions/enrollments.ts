"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { startTrial } from "@/lib/trial-server";
import { requireUser, requireAdmin } from "@/lib/session";
import { notify } from "@/lib/notifications";
import { runAction, UserFacingError, type ActionResult } from "@/lib/action-result";

export async function applyToCampaign(campaignId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "CREATOR",
      action: "campaign.apply",
      targetType: "Campaign",
      targetId: campaignId,
      success: "Applied to campaign",
    },
    async () => {
      const session = await requireUser();

      const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
      if (!campaign || campaign.status !== "ACTIVE") {
        throw new UserFacingError("This campaign isn't open for applications");
      }

      const existing = await prisma.campaignEnrollment.findUnique({
        where: { campaignId_userId: { campaignId, userId: session.user.id } },
      });
      if (existing) {
        throw new UserFacingError("You've already applied to this campaign");
      }

      await prisma.campaignEnrollment.create({
        data: { campaignId, userId: session.user.id },
      });

      revalidatePath(`/creator/campaigns/${campaignId}`);
      revalidatePath("/creator/campaigns");
    },
  );
}

export async function decideEnrollment(
  enrollmentId: string,
  decision: "APPROVED" | "REJECTED",
  /**
   * Let this creator straight onto full terms, skipping the campaign's
   * trial. Admin only, which `requireAdmin` below already is.
   * The default is deliberately false: a trial campaign is a trial
   * campaign, and skipping has to be a decision somebody took.
   */
  skipTrial = false,
): Promise<ActionResult> {
  return runAction(
    {
      kind: "CAMPAIGN",
      action: decision === "APPROVED" ? "enrollment.approve" : "enrollment.reject",
      targetType: "CampaignEnrollment",
      targetId: enrollmentId,
      success:
        decision === "APPROVED"
          ? skipTrial
            ? "Approved application, trial skipped"
            : "Approved application"
          : "Rejected application",
      context: { skipTrial },
    },
    async () => {
      const session = await requireAdmin();

      const enrollment = await prisma.campaignEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: decision,
          decidedAt: new Date(),
          decidedByUserId: session.user.id,
          // A fresh approval gets its moment even if an earlier one was seen.
          celebratedAt: null,
        },
        include: { campaign: { select: { id: true, brandName: true } } },
      });

      // An approval is the creator's cue to go link accounts and start
      // posting, so it points at the campaign's onboarding rather than a
      // generic list.
      await notify(
        enrollment.userId,
        decision === "APPROVED" ? "CAMPAIGN_NEW" : "SUBMISSION_REJECTED",
        decision === "APPROVED"
          ? `You're in on "${enrollment.campaign.brandName}". Set up your accounts to start posting.`
          : `Your application to "${enrollment.campaign.brandName}" wasn't accepted this time.`,
        decision === "APPROVED"
          ? `/creator/campaigns/${enrollment.campaignId}/start`
          : "/creator/campaigns",
      );

      if (decision === "APPROVED") {
        // A campaign with a trial starts everyone on it unless an admin
        // waved this creator through. startTrial does nothing when the
        // campaign has none, and is idempotent, so re-approving never
        // restarts someone else's clock.
        if (!skipTrial) await startTrial(enrollment.campaignId, enrollment.userId);
      }

      revalidatePath("/admin/creators");
      revalidatePath(`/admin/campaigns/${enrollment.campaignId}/applicants`);
      revalidatePath("/creator/campaigns");
    },
  );
}

/**
 * A creator stepping away from a campaign themselves. Lands in the same
 * REMOVED state an admin removal would -- their posts stop being tracked and
 * they can't submit -- but everything already earned stays untouched, since
 * leaving isn't forfeiting.
 */
export async function leaveCampaign(campaignId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "CREATOR",
      action: "campaign.leave",
      targetType: "Campaign",
      targetId: campaignId,
      success: "Left campaign",
    },
    async () => {
      const session = await requireUser();

      const enrollment = await prisma.campaignEnrollment.findUnique({
        where: { campaignId_userId: { campaignId, userId: session.user.id } },
      });
      if (!enrollment) {
        throw new UserFacingError("You're not on this campaign");
      }
      if (enrollment.status === "REMOVED") {
        throw new UserFacingError("You've already left this campaign");
      }

      await prisma.$transaction([
        prisma.campaignEnrollment.update({
          where: { id: enrollment.id },
          data: { status: "REMOVED", decidedAt: new Date() },
        }),
        // Frees the accounts tied to a campaign they're no longer on.
        // Soft-delete, so existing submissions keep their account.
        prisma.linkedAccount.updateMany({
          where: { campaignId, userId: session.user.id, removedAt: null },
          data: { removedAt: new Date() },
        }),
      ]);

      revalidatePath("/creator/campaigns");
      revalidatePath(`/creator/campaigns/${campaignId}`);
      revalidatePath("/creator/accounts");
    },
  );
}

/**
 * Puts a removed creator back on a campaign. Removal isn't a dead end -- it
 * gets used for a pause, a misclick, or a dispute that resolves, so it has to
 * be reversible from the same place it was done.
 *
 * Their linked accounts are deliberately NOT restored: a creator who left
 * voluntarily had theirs soft-deleted, and silently reviving those rows could
 * collide with a handle they've since linked elsewhere. The campaign page
 * already prompts for any missing platform, so re-linking is one click.
 */
export async function reinstateEnrollment(enrollmentId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "CAMPAIGN",
      action: "enrollment.reinstate",
      targetType: "CampaignEnrollment",
      targetId: enrollmentId,
      success: "Reinstated creator on campaign",
    },
    async () => {
      const session = await requireAdmin();

      const enrollment = await prisma.campaignEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "APPROVED",
          decidedAt: new Date(),
          decidedByUserId: session.user.id,
        },
        include: { campaign: { select: { brandName: true } } },
      });

      await notify(
        enrollment.userId,
        "CAMPAIGN_NEW",
        `You're back on "${enrollment.campaign.brandName}". Check your accounts are still linked.`,
        `/creator/campaigns/${enrollment.campaignId}/start`,
      );

      // Idempotent: puts a returning creator on the trial only if they were
      // never on one.
      await startTrial(enrollment.campaignId, enrollment.userId);

      revalidatePath("/admin/creators");
      revalidatePath(`/admin/creators/${enrollment.userId}`);
      revalidatePath(`/admin/campaigns/${enrollment.campaignId}/applicants`);
      revalidatePath("/creator/campaigns");
    },
  );
}

export async function removeFromCampaign(enrollmentId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "CAMPAIGN",
      action: "enrollment.remove",
      targetType: "CampaignEnrollment",
      targetId: enrollmentId,
      success: "Removed creator from campaign",
    },
    async () => {
      const session = await requireAdmin();

      const enrollment = await prisma.campaignEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "REMOVED",
          decidedAt: new Date(),
          decidedByUserId: session.user.id,
        },
        include: { campaign: { select: { brandName: true } } },
      });

      await notify(
        enrollment.userId,
        "REMOVED_FROM_CAMPAIGN",
        `You've been removed from "${enrollment.campaign.brandName}". You can no longer submit content for this campaign.`,
        "/creator/campaigns",
      );

      revalidatePath("/admin/creators");
      revalidatePath(`/admin/creators/${enrollment.userId}`);
      revalidatePath("/creator/campaigns");
    },
  );
}

/** The creator closed the "you're in" popup for this approval; it won't show again. */
export async function markEnrollmentCelebrated(enrollmentId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "CREATOR",
      action: "enrollment.celebrated",
      targetType: "CampaignEnrollment",
      targetId: enrollmentId,
      success: "Saw their campaign approval",
    },
    async () => {
      const session = await requireUser();
      await prisma.campaignEnrollment.updateMany({
        where: { id: enrollmentId, userId: session.user.id, celebratedAt: null },
        data: { celebratedAt: new Date() },
      });
      revalidatePath("/creator");
    },
  );
}
