"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin } from "@/lib/session";
import { submissionSchema } from "@/lib/validation";
import { recomputeClipEarning } from "@/lib/earnings";
import { notify } from "@/lib/notifications";
import { PLATFORM_LABELS } from "@/lib/platform";
import { runAction, UserFacingError, type ActionResult } from "@/lib/action-result";
import type { FormActionState } from "@/lib/form-errors";

export type SubmissionActionState = FormActionState;

export async function createSubmission(
  _prevState: SubmissionActionState,
  formData: FormData,
): Promise<SubmissionActionState> {
  const session = await getSession();
  if (!session?.user) {
    return { error: "You must be logged in" };
  }

  const linksRaw = formData.get("linksJson");
  let linksInput: unknown = [];
  if (typeof linksRaw === "string") {
    try {
      linksInput = JSON.parse(linksRaw);
    } catch {
      return { error: "Invalid input" };
    }
  }

  const parsed = submissionSchema.safeParse({
    campaignId: formData.get("campaignId"),
    links: linksInput,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { campaignId, links } = parsed.data;

  const enrollment = await prisma.campaignEnrollment.findUnique({
    where: { campaignId_userId: { campaignId, userId: session.user.id } },
    include: { campaign: true },
  });
  if (!enrollment || enrollment.status !== "APPROVED") {
    return { error: "You're not approved for that campaign" };
  }
  const campaign = enrollment.campaign;
  if (campaign.status !== "ACTIVE") {
    return { error: "That campaign is no longer active" };
  }

  const linkedAccounts = await prisma.linkedAccount.findMany({
    where: { id: { in: links.map((l) => l.linkedAccountId) } },
  });
  const accountById = new Map(linkedAccounts.map((a) => [a.id, a]));

  const coveredPlatforms = new Set<string>();
  for (const link of links) {
    const account = accountById.get(link.linkedAccountId);
    if (!account || account.userId !== session.user.id) {
      return { error: "Choose one of your linked accounts" };
    }
    if (account.campaignId !== campaignId) {
      return { error: "That account isn't linked to this campaign" };
    }
    if (!account.verified) {
      return { error: "That account isn't verified yet" };
    }
    if (coveredPlatforms.has(account.platform)) {
      return { error: "Only one link per platform is allowed" };
    }
    coveredPlatforms.add(account.platform);
  }

  if (campaign.requiredPlatforms.length > 0) {
    const missing = campaign.requiredPlatforms.filter((p) => !coveredPlatforms.has(p));
    if (missing.length > 0) {
      return {
        error: `A link is required for every platform this campaign needs -- missing ${missing
          .map((p) => PLATFORM_LABELS[p])
          .join(", ")}`,
      };
    }
  }

  // Shared even for a single link so campaigns that require just one
  // platform still pass the "every required platform covered" check in
  // computeClipPayout -- a clip group of one is still a group.
  const clipGroupId = randomUUID();

  await prisma.submission.createMany({
    data: links.map((link) => {
      const account = accountById.get(link.linkedAccountId)!;
      return {
        campaignId,
        userId: session.user.id,
        linkedAccountId: link.linkedAccountId,
        platform: account.platform,
        postUrl: link.postUrl,
        clipGroupId,
        captionUsed: link.captionUsed,
      };
    }),
  });

  revalidatePath("/creator/submissions");
  redirect("/creator/submissions");
}

export async function approveSubmission(
  submissionId: string,
  viewCount?: number,
): Promise<ActionResult> {
  return runAction(
    {
      kind: "SUBMISSION",
      action: "submission.approve",
      targetType: "Submission",
      targetId: submissionId,
      success: "Approved a submission",
      details: viewCount !== undefined ? { viewCount } : undefined,
    },
    async () => {
      const session = await requireAdmin();

      const submission = await prisma.submission.findUnique({
        where: { id: submissionId },
        include: { campaign: true },
      });
      if (!submission) {
        throw new UserFacingError("Submission not found");
      }

      // Nothing scrapes view counts in this copy, so the reviewer enters
      // the count when approving. It drives the earning computed below.
      if (viewCount === undefined || !Number.isInteger(viewCount) || viewCount < 0) {
        throw new UserFacingError("Enter a valid view count");
      }

      await prisma.$transaction([
        prisma.viewSnapshot.create({
          data: { submissionId, viewCount, source: "MANUAL" },
        }),
        prisma.submission.update({
          where: { id: submissionId },
          data: {
            status: "APPROVED",
            reviewedAt: new Date(),
            reviewedByUserId: session.user.id,
          },
        }),
      ]);

      // Only now that this submission's APPROVED status is actually committed
      // can the clip's earning recompute see it -- pay is per unique video,
      // so this always recomputes the whole clip group.
      if (submission.clipGroupId) {
        await recomputeClipEarning(submission.campaign, submission.userId, submission.clipGroupId);
      }

      await notify(
        submission.userId,
        "SUBMISSION_APPROVED",
        `Your submission to "${submission.campaign.brandName}" was approved.`,
        "/creator/submissions",
      );

      revalidatePath("/admin/submissions");
      revalidatePath("/creator/submissions");
      revalidatePath("/creator");
    },
  );
}

export async function rejectSubmission(
  submissionId: string,
  reason: string,
): Promise<ActionResult> {
  return runAction(
    {
      kind: "SUBMISSION",
      action: "submission.reject",
      targetType: "Submission",
      targetId: submissionId,
      success: "Rejected a submission",
      details: { reason },
    },
    async () => {
      const session = await requireAdmin();
      if (!reason.trim()) {
        throw new UserFacingError("A rejection reason is required");
      }

      const submission = await prisma.submission.update({
        where: { id: submissionId },
        data: {
          status: "REJECTED",
          rejectionReason: reason.trim(),
          reviewedAt: new Date(),
          reviewedByUserId: session.user.id,
        },
        include: { campaign: true },
      });

      // A rejected platform can never complete its clip group through this
      // submission -- recompute so an already-approved sibling stuck waiting
      // on it doesn't stay silently pending forever.
      if (submission.clipGroupId) {
        await recomputeClipEarning(submission.campaign, submission.userId, submission.clipGroupId);
      }

      await notify(
        submission.userId,
        "SUBMISSION_REJECTED",
        `Your submission to "${submission.campaign.brandName}" was rejected: ${submission.rejectionReason}`,
        "/creator/submissions",
      );

      revalidatePath("/admin/submissions");
      revalidatePath("/creator/submissions");
      revalidatePath("/creator");
    },
  );
}

// Genuine hard delete -- for a submission that's flat-out wrong (test data,
// duplicate, wrong campaign) rather than just not approved. Unlike
// rejecting, this removes it entirely and can't be recovered.
export async function deleteSubmission(submissionId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "SUBMISSION",
      action: "submission.delete",
      targetType: "Submission",
      targetId: submissionId,
      success: "Deleted a submission",
    },
    async () => {
      await requireAdmin();

      const submission = await prisma.submission.findUnique({
        where: { id: submissionId },
        include: { campaign: true },
      });
      if (!submission) {
        throw new UserFacingError("Submission not found");
      }

      await prisma.viewSnapshot.deleteMany({ where: { submissionId } });
      await prisma.submission.delete({ where: { id: submissionId } });

      if (submission.clipGroupId) {
        const siblingsLeft = await prisma.submission.count({
          where: { clipGroupId: submission.clipGroupId },
        });
        if (siblingsLeft === 0) {
          await prisma.earning.deleteMany({ where: { clipGroupId: submission.clipGroupId } });
        } else {
          await recomputeClipEarning(
            submission.campaign,
            submission.userId,
            submission.clipGroupId,
          );
        }
      }

      revalidatePath("/admin/submissions");
      revalidatePath("/creator/submissions");
    },
  );
}
