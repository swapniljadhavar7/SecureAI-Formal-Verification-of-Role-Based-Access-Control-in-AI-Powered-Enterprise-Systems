"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { applyToCampaign } from "@/actions/enrollments";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { LeaveCampaignCornerButton } from "@/components/campaigns/leave-campaign-corner-button";
import {
  CampaignDetailContent,
  type CampaignDetailData,
  type TopCreator,
} from "@/components/campaigns/campaign-detail-content";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { EnrollStatus, TrialState } from "@/generated/prisma/client";

const APPLIED_STATUS_LABELS: Partial<Record<EnrollStatus, string>> = {
  APPLIED: "Applied",
  APPROVED: "Approved",
  REJECTED: "Not selected",
  // Covers both an admin removing them and them leaving of their own accord --
  // both land in REMOVED, and "you've been removed" reads as a punishment to
  // someone who just chose to walk away.
  REMOVED: "No longer on this campaign",
};

export function CampaignCardWithModal({
  campaign,
  payRateLabel,
  applicantCount,
  matchPercent,
  topCreators,
  initialEnrollmentStatus,
  viewerTrialState = null,
}: {
  campaign: CampaignDetailData;
  payRateLabel: string;
  applicantCount: number;
  matchPercent: number | null;
  topCreators: TopCreator[];
  initialEnrollmentStatus: EnrollStatus | null;
  /** Where the viewer stands, so a creator who has passed is not told it is a trial. */
  viewerTrialState?: TrialState | null;
}) {
  const [open, setOpen] = useState(false);
  const [enrollmentStatus, setEnrollmentStatus] = useState(initialEnrollmentStatus);
  const [pending, startTransition] = useTransition();

  function handleApply() {
    startTransition(async () => {
      const result = await applyToCampaign(campaign.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setEnrollmentStatus("APPLIED");
      toast.success("Application submitted");
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <CampaignCard
        onClick={() => setOpen(true)}
        brandName={campaign.brandName}
        logoUrl={campaign.logoUrl}
        thumbnailUrl={campaign.thumbnailUrl}
        payRateLabel={payRateLabel}
        requiredPlatforms={campaign.requiredPlatforms}
        creatorCount={applicantCount}
        examples={campaign.contentExamples}
        muted={enrollmentStatus === "REMOVED"}
        cornerAction={
          enrollmentStatus === "APPROVED" ? (
            <LeaveCampaignCornerButton
              campaignId={campaign.id}
              onLeft={() => setEnrollmentStatus("REMOVED")}
            />
          ) : undefined
        }
        footer={
          <div className="border-t p-3">
            {enrollmentStatus ? (
              <div
                className={cn(
                  "flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 text-center text-sm font-medium",
                  enrollmentStatus === "APPROVED"
                    ? "bg-success/10 text-success"
                    : enrollmentStatus === "REMOVED"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {(enrollmentStatus === "APPLIED" || enrollmentStatus === "APPROVED") && (
                  <Check className="size-4" />
                )}
                {APPLIED_STATUS_LABELS[enrollmentStatus]}
              </div>
            ) : (
              <Button size="sm" className="w-full" disabled={pending} onClick={handleApply}>
                {pending ? "Applying..." : "Apply"}
              </Button>
            )}
          </div>
        }
      />
      <DialogContent className="max-w-4xl">
        <DialogBody>
          <CampaignDetailContent
            campaign={campaign}
            applicantCount={applicantCount}
            matchPercent={matchPercent}
            topCreators={topCreators}
            enrollmentStatus={enrollmentStatus}
            viewerTrialState={viewerTrialState}
            applyAction={handleApply}
            applyPending={pending}
            fullPageHref={`/creator/campaigns/${campaign.id}`}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
