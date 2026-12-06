"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin } from "@/lib/session";
import { linkedAccountSchema } from "@/lib/validation";
import { notify } from "@/lib/notifications";
import { PLATFORM_LABELS } from "@/lib/platform";
import { runAction, UserFacingError, type ActionResult } from "@/lib/action-result";
import { fieldErrorsFrom, type FormActionState } from "@/lib/form-errors";

export type AccountActionState = FormActionState;

export async function addLinkedAccount(
  _prevState: AccountActionState,
  formData: FormData
): Promise<AccountActionState> {
  // Validated before the logged action so a typo lands under its field
  // rather than in the activity log as a failed attempt.
  const parsed = linkedAccountSchema.safeParse({
    campaignId: formData.get("campaignId"),
    platform: formData.get("platform"),
    handle: formData.get("handle"),
    profileUrl: formData.get("profileUrl"),
  });
  if (!parsed.success) {
    return fieldErrorsFrom(parsed.error);
  }
  const { campaignId, platform, handle, profileUrl } = parsed.data;

  const result = await runAction(
    { kind: "CREATOR", action: "account.link", success: "Linked a social account" },
    async () => {
      const session = await requireUser();

      const enrollment = await prisma.campaignEnrollment.findUnique({
        where: { campaignId_userId: { campaignId, userId: session.user.id } },
      });
      if (!enrollment) {
        throw new UserFacingError("You're not enrolled in that campaign");
      }

      const existingForCampaign = await prisma.linkedAccount.findFirst({
        where: { campaignId, userId: session.user.id, platform, removedAt: null },
      });
      if (existingForCampaign) {
        throw new UserFacingError(
          "You already linked an account for this platform on this campaign"
        );
      }

      const existingHandle = await prisma.linkedAccount.findFirst({
        where: { platform, handle, removedAt: null },
      });
      if (existingHandle) {
        throw new UserFacingError(
          "That handle is already linked to a campaign -- use a different account"
        );
      }

      await prisma.linkedAccount.create({
        data: { userId: session.user.id, campaignId, platform, handle, profileUrl },
      });

      revalidatePath("/creator/accounts");
    }
  );

  return result.error ? { error: result.error } : { saved: true };
}

export async function removeLinkedAccount(accountId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "CREATOR",
      action: "account.remove",
      targetType: "LinkedAccount",
      targetId: accountId,
      success: "Removed a social account",
    },
    async () => {
      const session = await requireUser();

      const account = await prisma.linkedAccount.findUnique({ where: { id: accountId } });
      if (!account || account.userId !== session.user.id) {
        throw new UserFacingError("Account not found");
      }

      // Soft-delete, not a hard delete -- Submission's FK to this row is ON
      // DELETE RESTRICT (a video with real earnings can never lose its
      // account record), so a hard delete would fail outright for any account
      // that's ever tracked a post. This stops tracking and frees the
      // platform slot to re-link, while keeping submission/earning history.
      await prisma.linkedAccount.update({
        where: { id: accountId },
        data: { removedAt: new Date() },
      });
      revalidatePath("/creator/accounts");
    }
  );
}

export async function toggleAccountVerified(
  accountId: string,
  verified: boolean
): Promise<ActionResult> {
  return runAction(
    {
      kind: "ACCOUNT",
      action: verified ? "account.verify" : "account.unverify",
      targetType: "LinkedAccount",
      targetId: accountId,
      success: verified ? "Verified a social account" : "Un-verified a social account",
    },
    async () => {
      await requireAdmin();
      const account = await prisma.linkedAccount.update({
        where: { id: accountId },
        data: { verified },
        select: { id: true, userId: true, platform: true, handle: true, verified: true, campaign: { select: { brandName: true } } },
      });
      revalidatePath("/admin/accounts");
      revalidatePath("/creator/accounts");

      if (!verified) return;

      await notify(
        account.userId,
        "MILESTONE",
        `Your ${PLATFORM_LABELS[account.platform]} account @${account.handle} is verified for "${account.campaign.brandName}".`,
        "/creator/accounts"
      );
    }
  );
}

// Admin correction for a handle typo'd at link time or a profile URL that
// changed -- unlike the creator-facing form, this never touches
// verified/removedAt, and doesn't re-check the global [platform, handle]
// uniqueness the way addLinkedAccount does, since an admin fixing a typo is
// trusted to not collide it with another account on purpose.
export async function updateLinkedAccount(
  accountId: string,
  data: { handle: string; profileUrl: string }
): Promise<ActionResult> {
  return runAction(
    {
      kind: "ACCOUNT",
      action: "account.edit",
      targetType: "LinkedAccount",
      targetId: accountId,
      success: "Edited a social account",
      details: { handle: data.handle },
    },
    async () => {
      await requireAdmin();
      if (!data.handle.trim() || !data.profileUrl.trim()) {
        throw new UserFacingError("Handle and profile URL are required");
      }

      await prisma.linkedAccount.update({
        where: { id: accountId },
        data: { handle: data.handle.trim(), profileUrl: data.profileUrl.trim() },
      });

      revalidatePath("/admin/accounts");
      revalidatePath("/creator/accounts");
    }
  );
}

// Same soft-delete as the creator's own removeLinkedAccount, just without
// the ownership check -- lets an admin stop tracking any creator's account
// (e.g. it's abandoned or was linked wrong) without needing that creator to
// do it themselves. Submission's RESTRICT FK to this row is exactly why this
// stays a soft-delete: a hard delete would fail outright once the account
// has ever tracked a paid post.
export async function adminRemoveLinkedAccount(accountId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "ACCOUNT",
      action: "account.remove.admin",
      targetType: "LinkedAccount",
      targetId: accountId,
      success: "Removed a creator's social account",
    },
    async () => {
      await requireAdmin();
      await prisma.linkedAccount.update({
        where: { id: accountId },
        data: { removedAt: new Date() },
      });
      revalidatePath("/admin/accounts");
      revalidatePath("/creator/accounts");
    }
  );
}
