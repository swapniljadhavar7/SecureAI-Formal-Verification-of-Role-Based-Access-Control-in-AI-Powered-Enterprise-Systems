import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CampaignAdminNav } from "@/components/campaigns/campaign-admin-nav";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { DecideEnrollmentButtons } from "@/components/creators/decide-enrollment-buttons";
import { RemoveFromCampaignButton } from "@/components/creators/remove-from-campaign-button";
import { RankBadge } from "@/components/rank/rank-badge";
import { getStandingsForUsers } from "@/lib/creator-progress";
import { possibleDuplicates, type PossibleDuplicate } from "@/lib/email-address-server";
import { PossibleDuplicateNote } from "@/components/creators/possible-duplicate-note";
import { ENROLL_STATUS_LABELS } from "@/lib/enrollment";
import { TRIAL_STATE_LABELS } from "@/lib/trial";
import type {
  EnrollStatus,
  UgcExperience,
  ViewsGenerated,
  CreatorRank,
} from "@/generated/prisma/client";

const STATUS_VARIANT: Record<string, "success" | "secondary" | "destructive"> = {
  APPROVED: "success",
  APPLIED: "secondary",
  REJECTED: "destructive",
  REMOVED: "destructive",
};

/**
 * A campaign's applications, worked through in one sitting
 * (/admin/campaigns/:id/applicants). The page has already checked access.
 */
export async function ApplicantsView({ campaignId: id }: { campaignId: string }) {
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    select: {
      id: true,
      brandName: true,
      logoUrl: true,
      maxApplicants: true,
      // Whether a trial exists is what offers the "skip trial" button.
      trial: { select: { id: true } },
    },
  });
  if (!campaign) notFound();

  const enrollments = await prisma.campaignEnrollment.findMany({
    where: { campaignId: id },
    include: {
      user: {
        select: {
          id: true,
          displayName: true,
          email: true,
          avatarUrl: true,
          country: true,
          niches: true,
          tier: true,
          ugcExperience: true,
          viewsGenerated: true,
          portfolioUrl: true,
        },
      },
    },
    orderBy: { appliedAt: "asc" },
  });

  const userIds = [...new Set(enrollments.map((e) => e.user.id))];
  const [standings, duplicates] = await Promise.all([
    getStandingsForUsers(userIds),
    possibleDuplicates(userIds),
  ]);
  const rankOf = (userId: string) => standings.get(userId)?.rank.rank ?? "ROOKIE";

  const waiting = enrollments.filter((e) => e.status === "APPLIED");
  const decided = enrollments.filter((e) => e.status !== "APPLIED");
  const approvedCount = enrollments.filter((e) => e.status === "APPROVED").length;

  return (
    <div className="flex flex-col gap-8">
      <CampaignAdminNav campaignId={id} active="applicants" />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <BrandBadge
            logoUrl={campaign.logoUrl}
            brandName={campaign.brandName}
            className="text-h3"
            imageClassName="size-10"
          />
          <p className="text-muted-foreground">
            {approvedCount} creator{approvedCount === 1 ? "" : "s"} on this campaign
            {campaign.maxApplicants ? ` of ${campaign.maxApplicants} wanted` : ""}.
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Waiting on a decision ({waiting.length})</h2>
        {waiting.length === 0 ? (
          <p className="text-sm text-muted-foreground">No new applications right now.</p>
        ) : (
          <div className="stagger-in flex flex-col gap-4">
            {waiting.map((enrollment) => (
              <div
                key={enrollment.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4"
              >
                <ApplicantIdentity
                  user={enrollment.user}
                  appliedAt={enrollment.appliedAt}
                  rank={rankOf(enrollment.user.id)}
                  duplicates={duplicates.get(enrollment.user.id) ?? []}
                />
                <DecideEnrollmentButtons
                  enrollmentId={enrollment.id}
                  hasTrial={campaign.trial !== null}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Already decided ({decided.length})</h2>
        {decided.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing decided yet.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {decided.map((enrollment) => (
              <div
                key={enrollment.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4"
              >
                <ApplicantIdentity
                  user={enrollment.user}
                  appliedAt={enrollment.appliedAt}
                  rank={rankOf(enrollment.user.id)}
                  duplicates={duplicates.get(enrollment.user.id) ?? []}
                />
                <div className="flex items-center gap-3">
                  <Badge variant={STATUS_VARIANT[enrollment.status] ?? "secondary"}>
                    {ENROLL_STATUS_LABELS[enrollment.status as EnrollStatus]}
                  </Badge>
                  {/* Where they stand in the trial, if the campaign has one.
                      Decided on the Pay & trial tab -- a view count never
                      passes anyone by itself. */}
                  {enrollment.trialState !== "NONE" && (
                    <Badge
                      variant={
                        enrollment.trialState === "PENDING_REVIEW"
                          ? "default"
                          : enrollment.trialState === "FAILED"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {TRIAL_STATE_LABELS[enrollment.trialState]}
                    </Badge>
                  )}
                  {(enrollment.status === "APPROVED" || enrollment.status === "REMOVED") && (
                    <RemoveFromCampaignButton
                      enrollmentId={enrollment.id}
                      removed={enrollment.status === "REMOVED"}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ApplicantIdentity({
  user,
  appliedAt,
  rank,
  duplicates,
}: {
  rank: CreatorRank;
  /** Other accounts that look like this same person. See possibleDuplicates. */
  duplicates: PossibleDuplicate[];
  user: {
    id: string;
    displayName: string;
    email: string;
    avatarUrl: string | null;
    country: string | null;
    niches: string[];
    tier: string;
    ugcExperience: UgcExperience | null;
    viewsGenerated: ViewsGenerated | null;
    portfolioUrl: string | null;
  };
  appliedAt: Date;
}) {
  return (
    <div className="flex items-start gap-3">
      <CreatorAvatar displayName={user.displayName} avatarUrl={user.avatarUrl} />
      <div className="flex flex-col gap-0.5">
        <Link
          href={`/admin/creators/${user.id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {user.displayName}
        </Link>
        <span className="text-sm text-muted-foreground">{user.email}</span>
        <span className="text-xs text-muted-foreground">
          {user.country ?? "Location not set"}
          {user.niches.length > 0 && ` · ${user.niches.join(", ")}`}
          {` · applied ${appliedAt.toLocaleDateString()}`}
        </span>
        {/* The two questions that decide most applications, right where the
            decision is made rather than a click away on their profile. */}
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <RankBadge rank={rank} />
          {user.portfolioUrl && (
            <a
              href={user.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs underline underline-offset-4"
            >
              Portfolio
            </a>
          )}
        </div>
        <PossibleDuplicateNote duplicates={duplicates} />
      </div>
    </div>
  );
}
