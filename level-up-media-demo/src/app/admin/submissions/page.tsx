import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { ReviewSubmissionForm } from "@/components/submissions/review-submission-form";
import { DeleteSubmissionButton } from "@/components/submissions/delete-submission-button";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { SUB_STATUS_LABELS } from "@/lib/submission";
import { formatCents } from "@/lib/money";
import { ON_LINKED_ACCOUNT } from "@/lib/submission-scope";
import type { Platform, SubStatus } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

const REVIEWED_STATUS_VARIANT: Record<string, "success" | "destructive"> = {
  APPROVED: "success",
  REJECTED: "destructive",
};

export default async function AdminSubmissionsPage() {
  const [pending, recentlyReviewed] = await Promise.all([
    prisma.submission.findMany({
      where: { status: "PENDING", ...ON_LINKED_ACCOUNT },
      include: { user: true, campaign: true, linkedAccount: true },
      orderBy: { submittedAt: "asc" },
    }),
    prisma.submission.findMany({
      where: { status: { in: ["APPROVED", "REJECTED"] } },
      include: { user: true, campaign: true },
      orderBy: { reviewedAt: "desc" },
      take: 10,
    }),
  ]);

  const reviewedClipGroupIds = [
    ...new Set(recentlyReviewed.map((s) => s.clipGroupId).filter((id) => id !== null)),
  ];
  const earningByClipGroup = new Map<string, number>();
  if (reviewedClipGroupIds.length > 0) {
    const earnings = await prisma.earning.findMany({
      where: { clipGroupId: { in: reviewedClipGroupIds } },
      select: { clipGroupId: true, amountCents: true },
    });
    for (const e of earnings) earningByClipGroup.set(e.clipGroupId, e.amountCents);
  }

  const clipGroupIds = [...new Set(pending.map((s) => s.clipGroupId).filter((id) => id !== null))];
  const siblingsByGroup = new Map<string, { platform: Platform; status: SubStatus }[]>();
  if (clipGroupIds.length > 0) {
    const allInGroups = await prisma.submission.findMany({
      where: { clipGroupId: { in: clipGroupIds } },
      select: { clipGroupId: true, platform: true, status: true },
    });
    for (const s of allInGroups) {
      if (!s.clipGroupId) continue;
      const list = siblingsByGroup.get(s.clipGroupId) ?? [];
      list.push({ platform: s.platform, status: s.status });
      siblingsByGroup.set(s.clipGroupId, list);
    }
  }

  return (
    <div className="stagger-in flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-h3">Submissions</h1>
          <p className="text-muted-foreground">
            Review what creators submitted. Enter the view count to approve.
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Pending review ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing waiting on review.</p>
        ) : (
          pending.map((submission) => {
            const clipSiblings = submission.clipGroupId
              ? (siblingsByGroup.get(submission.clipGroupId) ?? []).filter(
                  (s) => s.platform !== submission.platform,
                )
              : [];
            return (
              <div
                key={submission.id}
                className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <BrandBadge
                      logoUrl={submission.campaign.logoUrl}
                      brandName={submission.campaign.brandName}
                    />
                    <PlatformIcon platform={submission.platform} className="size-5" />
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {submission.user.displayName} ({submission.user.email}) · @
                    {submission.linkedAccount.handle}
                  </span>
                  <div className="flex flex-wrap gap-3 text-sm">
                    <a
                      href={submission.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-4"
                    >
                      View post
                    </a>
                  </div>
                  {submission.captionUsed && (
                    <p className="text-sm text-muted-foreground">
                      Caption: {submission.captionUsed}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    Requires: {submission.campaign.minViewsThreshold.toLocaleString()}+ views
                    {submission.campaign.requiredHashtags.length > 0 &&
                      ` · ${submission.campaign.requiredHashtags.map((t) => `#${t}`).join(" ")}`}
                    {submission.campaign.linkInBioRequired && " · link in bio"}
                  </p>
                  {clipSiblings.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span>Same clip also on:</span>
                      {clipSiblings.map((s, i) => (
                        <span key={i} className="flex items-center gap-1">
                          <PlatformIcon platform={s.platform} className="size-4" />
                          {SUB_STATUS_LABELS[s.status]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <ReviewSubmissionForm submissionId={submission.id} />
                  <DeleteSubmissionButton submissionId={submission.id} />
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Recently reviewed</h2>
        {recentlyReviewed.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing reviewed yet.</p>
        ) : (
          recentlyReviewed.map((submission) => {
            const amountCents = submission.clipGroupId
              ? earningByClipGroup.get(submission.clipGroupId)
              : undefined;
            return (
              <div
                key={submission.id}
                className="flex items-center justify-between gap-4 rounded-lg border p-4"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <BrandBadge
                      logoUrl={submission.campaign.logoUrl}
                      brandName={submission.campaign.brandName}
                    />
                    <Badge variant={REVIEWED_STATUS_VARIANT[submission.status]}>
                      {SUB_STATUS_LABELS[submission.status]}
                    </Badge>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {submission.user.displayName}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {amountCents !== undefined && (
                    <span className="text-sm font-medium">{formatCents(amountCents)}</span>
                  )}
                  <DeleteSubmissionButton submissionId={submission.id} />
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
