"use server";

import { revalidatePath } from "next/cache";
import { rangeTopColumns } from "@/lib/pay-structure";
import { syncRangeOffers } from "@/lib/pay-structure-server";
import { applyCampaignTrial } from "@/lib/trial-server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { campaignSchema } from "@/lib/validation";
import { parseCampaignFormData } from "@/lib/campaign-form-data";
import { notifyAllCreators } from "@/lib/notifications";
import { logActivity } from "@/lib/activity-log";
import { fieldErrorsFrom, type FormActionState } from "@/lib/form-errors";
import { resolveExampleLink, type ExampleMeta } from "@/lib/content-examples";

export type CampaignActionState = FormActionState;

/** Schema paths whose input on the form is named differently (cents vs dollars). */
const FIELD_ALIASES = {
  cpmCents: "cpmDollars",
  basePayCents: "basePayDollars",
  monthlyRetainerCents: "monthlyRetainerDollars",
  payRangeTopCents: "payRangeTopDollars",
  budgetCents: "budgetDollars",
  perVideoCapCents: "perVideoCapDollars",
  perPlatformCapCents: "perPlatformCapDollars",
};

type ExampleInput = NonNullable<z.infer<typeof campaignSchema>["contentExamples"]>[number];

/**
 * Turns the form's example links into rows to store. Links are resolved to
 * a thumbnail and player (skipped when the same link is already on the
 * campaign, so re-saving doesn't re-fetch every time).
 */
async function prepareExamples(
  inputs: ExampleInput[] | undefined,
  existing: ExampleMeta[],
): Promise<(ExampleMeta & { sortOrder: number })[]> {
  if (!inputs) return [];
  const known = new Map(existing.map((e) => [e.url, e]));
  const rows: (ExampleMeta & { sortOrder: number })[] = [];
  for (const [i, input] of inputs.entries()) {
    const meta = known.get(input.url) ?? (await resolveExampleLink(input.url));
    rows.push({ ...meta, sortOrder: i });
  }
  return rows;
}

export async function createCampaign(
  _prevState: CampaignActionState,
  formData: FormData,
): Promise<CampaignActionState> {
  const session = await requireAdmin();

  const parsed = parseCampaignFormData(formData);
  if (!parsed.success) {
    return fieldErrorsFrom(parsed.error, FIELD_ALIASES);
  }
  const {
    tiers,
    socialLinks,
    contentExamples,
    startsAt,
    endsAt,
    payRangeTopCents,
    trial,
    ...data
  } = parsed.data;

  const examples = await prepareExamples(contentExamples, []);

  const campaign = await prisma.campaign.create({
    data: {
      ...data,
      // The top of the advertised range, in whichever column its unit
      // belongs to.
      ...rangeTopColumns(data.payModel, payRangeTopCents),
      startsAt: startsAt ? new Date(startsAt) : undefined,
      endsAt: endsAt ? new Date(endsAt) : undefined,
      tiers: tiers
        ? { create: tiers.map((t) => ({ minViews: t.minViews, payoutCents: t.payoutCents })) }
        : undefined,
      socialLinks: socialLinks ? { create: socialLinks } : undefined,
      contentExamples: { create: examples },
    },
  });

  await applyCampaignTrial(campaign.id, trial);

  // The pay range becomes the two end offers, so the card reads
  // "$15-$20/vid" from the same rows that pay people.
  await syncRangeOffers({
    campaignId: campaign.id,
    payModel: campaign.payModel,
    cpmCents: campaign.cpmCents,
    basePayCents: campaign.basePayCents,
    topCents: payRangeTopCents,
  });

  logActivity({
    kind: "CAMPAIGN",
    action: "campaign.create",
    message: `Created campaign "${campaign.brandName}"`,
    actorId: session.user.id,
    actorEmail: session.user.email,
    targetType: "Campaign",
    targetId: campaign.id,
    details: { status: campaign.status, payModel: campaign.payModel },
  });

  revalidatePath("/admin/campaigns");
  redirect(`/admin/campaigns/${campaign.id}`);
}

export async function updateCampaign(
  campaignId: string,
  _prevState: CampaignActionState,
  formData: FormData,
): Promise<CampaignActionState> {
  const session = await requireAdmin();

  const parsed = parseCampaignFormData(formData);
  if (!parsed.success) {
    return fieldErrorsFrom(parsed.error, FIELD_ALIASES);
  }
  const {
    tiers,
    socialLinks,
    contentExamples,
    startsAt,
    endsAt,
    payRangeTopCents,
    trial,
    ...data
  } = parsed.data;

  const before = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: {
      status: true,
      contentExamples: {
        select: {
          kind: true,
          url: true,
          platform: true,
          title: true,
          thumbnailUrl: true,
          embedUrl: true,
        },
      },
    },
  });

  const examples = await prepareExamples(contentExamples, before?.contentExamples ?? []);

  await prisma.$transaction([
    prisma.campaignPayoutTier.deleteMany({ where: { campaignId } }),
    prisma.campaignSocialLink.deleteMany({ where: { campaignId } }),
    prisma.campaignContentExample.deleteMany({ where: { campaignId } }),
    prisma.campaign.update({
      where: { id: campaignId },
      data: {
        ...data,
        ...rangeTopColumns(data.payModel, payRangeTopCents),
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null,
        tiers: tiers
          ? {
              create: tiers.map((t) => ({
                minViews: t.minViews,
                payoutCents: t.payoutCents,
              })),
            }
          : undefined,
        socialLinks: socialLinks ? { create: socialLinks } : undefined,
        contentExamples: { create: examples },
      },
    }),
  ]);

  if (before && before.status !== "ACTIVE" && data.status === "ACTIVE") {
    await notifyAllCreators(
      "CAMPAIGN_NEW",
      `New campaign from ${data.brandName} is now open for applications.`,
      `/creator/campaigns/${campaignId}`,
    );
  }

  logActivity({
    kind: "CAMPAIGN",
    action: "campaign.update",
    message: `Edited campaign "${data.brandName}"`,
    actorId: session.user.id,
    actorEmail: session.user.email,
    targetType: "Campaign",
    targetId: campaignId,
    details: { statusBefore: before?.status ?? null, statusAfter: data.status },
  });

  await applyCampaignTrial(campaignId, trial);

  await syncRangeOffers({
    campaignId,
    payModel: data.payModel,
    cpmCents: data.cpmCents ?? null,
    basePayCents: data.basePayCents ?? null,
    topCents: payRangeTopCents,
  });

  revalidatePath("/admin/campaigns");
  revalidatePath(`/admin/campaigns/${campaignId}`);
  return { saved: true };
}

export async function deleteCampaign(campaignId: string) {
  const session = await requireAdmin();

  const target = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { brandName: true },
  });

  // LinkedAccount, CampaignSocialLink, CampaignContentExample, and
  // CampaignPayoutTier all cascade automatically at the DB level.
  // Submission, ViewSnapshot, Earning, and CampaignEnrollment don't (their
  // FKs default to RESTRICT), so a real campaign -- meaning one with actual
  // activity -- blocked every delete outright until this cleared them
  // manually first. This permanently destroys that campaign's submission
  // and earning history; there's no undo.
  const submissionIds = (
    await prisma.submission.findMany({ where: { campaignId }, select: { id: true } })
  ).map((s) => s.id);

  await prisma.$transaction([
    prisma.viewSnapshot.deleteMany({ where: { submissionId: { in: submissionIds } } }),
    prisma.submission.deleteMany({ where: { campaignId } }),
    prisma.earning.deleteMany({ where: { campaignId } }),
    prisma.campaignEnrollment.deleteMany({ where: { campaignId } }),
    prisma.campaign.delete({ where: { id: campaignId } }),
  ]);

  logActivity({
    kind: "CAMPAIGN",
    action: "campaign.delete",
    message: `Deleted campaign "${target?.brandName ?? campaignId}" and all its submissions`,
    actorId: session.user.id,
    actorEmail: session.user.email,
    targetType: "Campaign",
    targetId: campaignId,
    details: { submissionsDeleted: submissionIds.length },
  });

  revalidatePath("/admin/campaigns");
  redirect("/admin/campaigns");
}
