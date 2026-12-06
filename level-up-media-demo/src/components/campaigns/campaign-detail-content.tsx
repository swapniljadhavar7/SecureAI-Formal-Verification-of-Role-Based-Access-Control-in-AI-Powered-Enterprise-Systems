import Link from "next/link";
import Image from "next/image";
import { Building2, ExternalLink, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { ExampleGallery, type ExampleItem } from "@/components/campaigns/example-gallery";
import {
  CAMPAIGN_STATUS_LABELS,
  PAY_MODEL_LABELS,
  getBonusTiers,
  getPayRangeLabel,
  getPayRateLabel,
} from "@/lib/campaign";
import { describePay, paysViewBonuses } from "@/lib/pay-structure";
import { isPaidAsTrial, shouldLeadWithTrial, trialCriteriaLine } from "@/lib/trial";
import { ENROLL_STATUS_LABELS } from "@/lib/enrollment";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import type {
  CampaignStatus,
  EnrollStatus,
  PayModel,
  Platform,
  TrialState,
} from "@/generated/prisma/client";

const STATUS_BADGE_VARIANT: Record<
  CampaignStatus,
  "success" | "secondary" | "warning" | "outline"
> = {
  ACTIVE: "success",
  DRAFT: "secondary",
  PAUSED: "warning",
  ENDED: "outline",
};

export type CampaignDetailData = {
  id: string;
  brandName: string;
  logoUrl: string | null;
  thumbnailUrl: string | null;
  websiteUrl: string | null;
  socialLinks: { platform: Platform; url: string }[];
  status: CampaignStatus;
  /// Decides whether a creator submits a posted link or a folder of drafts.
  description: string;
  payModel: PayModel;
  cpmCents: number | null;
  tiers: { minViews: number; payoutCents: number }[];
  minVideosPerMonth: number;
  maxVideosPerMonth: number;
  requiredPlatforms: Platform[];
  contentExamples: ExampleItem[];
  maxApplicants: number | null;
  creatorsWantedMin: number | null;
  creatorsWantedMax: number | null;
  targetLocations: string[];
  targetAgeMin: number | null;
  targetAgeMax: number | null;
  targetNiches: string[];
  targetGender: string | null;
  templateUrl: string | null;
  tutorialUrl: string | null;
  /**
   * The trial, when the campaign runs one. Its absence is what "no trial"
   * means -- there is no boolean to drift out of step with it.
   */
  trial: {
    payModel: PayModel;
    cpmCents: number | null;
    basePayCents: number | null;
    tiers: { minViews: number; payoutCents: number }[];
    maxDays: number | null;
    maxVideos: number | null;
    requiredVideos: number;
    requiredViews: number;
  } | null;
};

export type TopCreator = { userId: string; displayName: string; earningsCents: number };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b py-3 last:border-b-0 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <p className="text-overline text-muted-foreground">{label}</p>
      <div className="text-sm">{children}</div>
    </div>
  );
}

export function CampaignDetailContent({
  campaign,
  applicantCount,
  matchPercent,
  topCreators,
  enrollmentStatus,
  viewerTrialState = null,
  applyAction,
  applyPending,
  fullPageHref,
}: {
  campaign: CampaignDetailData;
  applicantCount: number;
  matchPercent: number | null;
  topCreators: TopCreator[];
  enrollmentStatus: EnrollStatus | null;
  /** Where the viewer stands, so the card can lead with the rate they are on. */
  viewerTrialState?: TrialState | null;
  applyAction?: () => void;
  applyPending?: boolean;
  fullPageHref?: string;
}) {
  const bonusTiers = paysViewBonuses(campaign.payModel) ? getBonusTiers(campaign) : [];
  const trial = campaign.trial;
  const approved = enrollmentStatus === "APPROVED";
  const leadWithTrial = shouldLeadWithTrial(trial !== null, enrollmentStatus, viewerTrialState);
  const spotsLeft =
    campaign.maxApplicants !== null ? campaign.maxApplicants - applicantCount : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 pr-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
            {campaign.logoUrl ? (
              <Image src={campaign.logoUrl} alt="" fill className="object-cover" unoptimized />
            ) : (
              <Building2 className="size-6 text-muted-foreground/50" />
            )}
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold tracking-tight">{campaign.brandName}</h2>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {campaign.websiteUrl && (
                <a
                  href={campaign.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  <Globe className="size-3.5" />
                  {campaign.websiteUrl.replace(/^https?:\/\//, "")}
                </a>
              )}
              {campaign.socialLinks.map((link, i) => (
                <a
                  key={i}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <PlatformIcon platform={link.platform} className="size-4" />
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant={STATUS_BADGE_VARIANT[campaign.status]}>
            {CAMPAIGN_STATUS_LABELS[campaign.status]}
          </Badge>
          {fullPageHref && (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={fullPageHref} />}
            >
              Open full page
              <ExternalLink className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {leadWithTrial && trial && (
        <div className="flex flex-col gap-1 rounded-lg border border-primary/40 bg-primary/5 p-4">
          <p className="text-overline text-primary">
            {approved && isPaidAsTrial(viewerTrialState ?? "NONE")
              ? "You're on trial"
              : "Trial first"}
          </p>
          <p className="text-sm font-medium">{describePay(trial, formatCents)} until you pass.</p>
          <p className="text-sm text-muted-foreground">
            To pass: {trialCriteriaLine(trial)}. An admin decides.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="flex flex-col">
          <Row label="Deliverables">
            <span className="font-semibold">
              {campaign.minVideosPerMonth}&ndash;{campaign.maxVideosPerMonth}
            </span>{" "}
            videos created per month
          </Row>

          {campaign.requiredPlatforms.length > 0 && (
            <Row label="Platforms">
              <div className="flex items-center gap-2">
                {campaign.requiredPlatforms.map((platform) => (
                  <PlatformIcon key={platform} platform={platform} className="size-8" />
                ))}
              </div>
            </Row>
          )}

          <Row label={leadWithTrial ? "Pay on trial" : "Pay"}>
            {leadWithTrial && trial ? (
              <div className="flex flex-col gap-1">
                <span className="font-semibold">{describePay(trial, formatCents)}</span>
                <span className="text-muted-foreground">
                  After you pass: {getPayRateLabel(campaign)} ({PAY_MODEL_LABELS[campaign.payModel]}
                  )
                </span>
              </div>
            ) : (
              <>
                <span className="font-semibold">{getPayRangeLabel(campaign)}</span>
                <span className="ml-2 text-muted-foreground">
                  ({PAY_MODEL_LABELS[campaign.payModel]})
                </span>
              </>
            )}
          </Row>

          {bonusTiers.length > 0 && (
            <Row label="Bonuses">
              <ul className="flex flex-col gap-0.5">
                {bonusTiers.map((tier, i) => (
                  <li key={i}>
                    {tier.minViews.toLocaleString()} views: {formatCents(tier.payoutCents)}
                  </li>
                ))}
              </ul>
            </Row>
          )}

          {campaign.contentExamples.length > 0 && (
            <Row label="Content examples">
              <ExampleGallery items={campaign.contentExamples} />
            </Row>
          )}

          <Row label="About">
            <p className="whitespace-pre-wrap text-muted-foreground">{campaign.description}</p>
          </Row>

          {(campaign.templateUrl || campaign.tutorialUrl) && (
            <Row label="Resources">
              <div className="flex flex-wrap gap-2">
                {campaign.templateUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={
                      <a href={campaign.templateUrl} target="_blank" rel="noopener noreferrer" />
                    }
                  >
                    View template
                  </Button>
                )}
                {campaign.tutorialUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={
                      <a href={campaign.tutorialUrl} target="_blank" rel="noopener noreferrer" />
                    }
                  >
                    View tutorial
                  </Button>
                )}
              </div>
            </Row>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {matchPercent !== null && (
            <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-3">
              <div className="flex shrink-0 flex-col items-center leading-none">
                <span className="text-lg font-bold text-success">{matchPercent}%</span>
                <span className="mt-0.5 text-[0.65rem] font-medium tracking-wide text-success/80 uppercase">
                  Match
                </span>
              </div>
              <p className="min-w-0 flex-1 text-sm text-foreground/80">
                {matchPercent >= 80
                  ? "You're a strong match. Your profile fits what this brand is looking for."
                  : matchPercent >= 40
                    ? "You're a partial match for this brand's criteria."
                    : "This brand is looking for a different profile than yours."}
              </p>
            </div>
          )}

          {enrollmentStatus ? (
            <div className="flex flex-col gap-2">
              <div
                className={cn(
                  "rounded-lg border p-3 text-sm",
                  enrollmentStatus === "APPROVED" && "border-success/30 bg-success/10",
                  (enrollmentStatus === "REJECTED" || enrollmentStatus === "REMOVED") &&
                    "border-destructive/30 bg-destructive/10",
                )}
              >
                {enrollmentStatus === "REJECTED"
                  ? "The brand passed on your application for this campaign."
                  : enrollmentStatus === "REMOVED"
                    ? "You've been removed from this campaign and can no longer submit content for it."
                    : `Status: ${ENROLL_STATUS_LABELS[enrollmentStatus]}`}
              </div>
              {enrollmentStatus === "APPROVED" && (
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href={`/creator/submit?campaignId=${campaign.id}`} />}
                >
                  Submit content
                </Button>
              )}
            </div>
          ) : applyAction ? (
            <Button onClick={applyAction} disabled={applyPending} className="w-full">
              {applyPending ? "Applying..." : "Apply now"}
            </Button>
          ) : null}

          {campaign.maxApplicants !== null && (
            <div className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  {applicantCount} of {campaign.maxApplicants} applied
                </span>
                {spotsLeft !== null && (
                  <span
                    className={cn(
                      "font-medium",
                      spotsLeft <= 5 ? "text-warning-foreground" : "text-muted-foreground",
                    )}
                  >
                    {Math.max(spotsLeft, 0)} spots left
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.min((applicantCount / campaign.maxApplicants) * 100, 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {(campaign.creatorsWantedMin || campaign.creatorsWantedMax) && (
            <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
              <p className="text-overline text-muted-foreground">
                Looking for{" "}
                {campaign.creatorsWantedMin && campaign.creatorsWantedMax
                  ? `${campaign.creatorsWantedMin}-${campaign.creatorsWantedMax}`
                  : (campaign.creatorsWantedMin ?? campaign.creatorsWantedMax)}{" "}
                creators
              </p>
              <div className="flex flex-wrap gap-1">
                {campaign.targetLocations.map((loc) => (
                  <Badge key={loc} variant="secondary">
                    {loc}
                  </Badge>
                ))}
                {(campaign.targetAgeMin || campaign.targetAgeMax) && (
                  <Badge variant="secondary">
                    Age {campaign.targetAgeMin ?? "0"}-{campaign.targetAgeMax ?? "+"}
                  </Badge>
                )}
                {campaign.targetNiches.map((niche) => (
                  <Badge key={niche} variant="secondary">
                    {niche}
                  </Badge>
                ))}
                {campaign.targetGender && (
                  <Badge variant="secondary">{campaign.targetGender}</Badge>
                )}
              </div>
            </div>
          )}

          {topCreators.length > 0 && (
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              <p className="text-overline text-muted-foreground">Top creators</p>
              <ul className="flex flex-col gap-1.5">
                {topCreators.map((creator, i) => (
                  <li key={creator.userId} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 truncate">
                      <span className="w-4 shrink-0 text-xs text-muted-foreground">{i + 1}</span>
                      <span className="truncate">{creator.displayName}</span>
                    </span>
                    <span className="shrink-0 font-medium">
                      {formatCents(creator.earningsCents)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
