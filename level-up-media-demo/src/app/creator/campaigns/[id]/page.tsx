import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { ApplyButton } from "@/components/campaigns/apply-button";
import { CampaignDetailContent } from "@/components/campaigns/campaign-detail-content";
import { LeaveCampaignButton } from "@/components/campaigns/leave-campaign-button";
import { TrialStatusCard } from "@/components/campaigns/trial-status-card";
import { creatorTrial } from "@/lib/trial-server";
import { APP_TIMEZONE } from "@/lib/timezone";
import { Button } from "@/components/ui/button";
import { trialCriteriaLine } from "@/lib/trial";
import { computeMatchPercent } from "@/lib/match";
import { getTopCreatorsByCampaign } from "@/lib/top-creators";
import { PLATFORM_LABELS } from "@/lib/platform";
import type { Platform } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export default async function CreatorCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      tiers: { orderBy: { minViews: "asc" } },
      trial: {
        select: {
          payModel: true,
          cpmCents: true,
          basePayCents: true,
          maxDays: true,
          maxVideos: true,
          requiredVideos: true,
          requiredViews: true,
          tiers: { select: { minViews: true, payoutCents: true } },
        },
      },
      socialLinks: true,
      contentExamples: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!campaign || campaign.status !== "ACTIVE") {
    notFound();
  }

  const [enrollment, applicantCount, topCreatorsByCampaign, creatorProfile] = await Promise.all([
    session?.user
      ? prisma.campaignEnrollment.findUnique({
          where: {
            campaignId_userId: { campaignId: campaign.id, userId: session.user.id },
          },
        })
      : Promise.resolve(null),
    prisma.campaignEnrollment.count({ where: { campaignId: campaign.id } }),
    getTopCreatorsByCampaign([campaign.id]),
    session?.user
      ? prisma.user.findUnique({
          where: { id: session.user.id },
          select: { country: true, age: true, gender: true, niches: true },
        })
      : Promise.resolve(null),
  ]);

  const matchPercent = creatorProfile ? computeMatchPercent(creatorProfile, campaign) : null;

  // Which of this campaign's platforms they still owe a handle for -- the
  // prompt only makes sense once they're actually on the campaign.
  const linkedAccounts =
    session?.user && enrollment?.status === "APPROVED"
      ? await prisma.linkedAccount.findMany({
          where: { campaignId: campaign.id, userId: session.user.id, removedAt: null },
          select: { platform: true },
        })
      : [];
  const linkedPlatforms = new Set(linkedAccounts.map((a) => a.platform));
  const missingPlatforms: Platform[] = campaign.requiredPlatforms.filter(
    (p) => !linkedPlatforms.has(p),
  );

  // Where they stand in the trial, if the campaign runs one and they are on
  // it. The deadline is formatted here, on the server: APP_TIMEZONE is
  // server-only, and formatting it in the browser would shift the date for
  // anyone outside that zone (decisions.md #6).
  const onCampaign = enrollment?.status === "APPROVED" && session?.user;
  const trial = onCampaign ? await creatorTrial(campaign.id, session.user.id) : null;
  const deadlineLabel =
    trial?.evaluation.deadline != null
      ? trial.evaluation.deadline.toLocaleDateString("en-US", {
          timeZone: APP_TIMEZONE,
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;

  return (
    <div className="flex flex-col gap-4">
      <CampaignDetailContent
        campaign={campaign}
        applicantCount={applicantCount}
        matchPercent={matchPercent}
        topCreators={topCreatorsByCampaign.get(campaign.id) ?? []}
        enrollmentStatus={enrollment?.status ?? null}
        viewerTrialState={enrollment?.trialState ?? null}
      />
      {!enrollment && <ApplyButton campaignId={campaign.id} />}

      {enrollment?.status === "APPROVED" && (
        <div className="flex flex-col gap-4">
          {trial && (
            <TrialStatusCard
              state={trial.state}
              progress={trial.evaluation.summary}
              deadlineLabel={deadlineLabel}
              videosRemaining={trial.evaluation.videosRemaining}
              criteria={trialCriteriaLine(trial.config)}
              decisionNote={enrollment.trialDecisionNote}
            />
          )}

          {missingPlatforms.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 p-4">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">
                  Add your {missingPlatforms.map((p) => PLATFORM_LABELS[p]).join(", ")}{" "}
                  {missingPlatforms.length === 1 ? "handle" : "handles"}
                </p>
              </div>
              <Button
                nativeButton={false}
                render={<Link href={`/creator/campaigns/${campaign.id}/start`} />}
              >
                Link accounts
              </Button>
            </div>
          )}

          <LeaveCampaignButton campaignId={campaign.id} />
        </div>
      )}
    </div>
  );
}
