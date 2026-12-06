import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CampaignAdminNav } from "@/components/campaigns/campaign-admin-nav";
import { ReviewSubmissionForm } from "@/components/submissions/review-submission-form";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { SUB_STATUS_LABELS } from "@/lib/submission";
import { formatCents } from "@/lib/money";
import { ON_LINKED_ACCOUNT } from "@/lib/submission-scope";

const REVIEWED_STATUS_VARIANT: Record<string, "success" | "destructive"> = {
  APPROVED: "success",
  REJECTED: "destructive",
};

/** A campaign's videos waiting on review (/admin/campaigns/:id/submissions). */
export async function SubmissionsReviewView({ campaignId: id }: { campaignId: string }) {
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, brandName: true, logoUrl: true },
  });
  if (!campaign) notFound();

  const [pending, recentlyReviewed] = await Promise.all([
    prisma.submission.findMany({
      where: {
        campaignId: id,
        status: "PENDING",
        ...ON_LINKED_ACCOUNT,
      },
      include: { user: true, linkedAccount: true },
      orderBy: { submittedAt: "asc" },
    }),
    prisma.submission.findMany({
      where: {
        campaignId: id,
        status: { in: ["APPROVED", "REJECTED"] },
      },
      include: { user: true },
      orderBy: { reviewedAt: "desc" },
      take: 10,
    }),
  ]);

  const reviewedClipGroupIds = [
    ...new Set(recentlyReviewed.map((s) => s.clipGroupId).filter((v): v is string => v !== null)),
  ];
  const earningByClipGroup = new Map<string, number>();
  if (reviewedClipGroupIds.length > 0) {
    const earnings = await prisma.earning.findMany({
      where: { clipGroupId: { in: reviewedClipGroupIds } },
      select: { clipGroupId: true, amountCents: true },
    });
    for (const e of earnings) earningByClipGroup.set(e.clipGroupId, e.amountCents);
  }

  return (
    <div className="flex flex-col gap-8">
      <CampaignAdminNav campaignId={id} active="submissions" />

      <BrandBadge
        logoUrl={campaign.logoUrl}
        brandName={campaign.brandName}
        className="text-h3"
        imageClassName="size-10"
      />

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Pending review ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing waiting on review.</p>
        ) : (
          pending.map((submission) => (
            <div
              key={submission.id}
              className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <PlatformIcon platform={submission.platform} className="size-5" />
                </div>
                <span className="text-sm text-muted-foreground">
                  {submission.user.displayName} ({submission.user.email}) &middot; @
                  {submission.linkedAccount.handle}
                </span>
                <a
                  href={submission.postUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm underline underline-offset-4"
                >
                  View post
                </a>
              </div>
              <ReviewSubmissionForm submissionId={submission.id} />
            </div>
          ))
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
                  <Badge variant={REVIEWED_STATUS_VARIANT[submission.status]}>
                    {SUB_STATUS_LABELS[submission.status]}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {submission.user.displayName}
                  </span>
                </div>
                {amountCents !== undefined && (
                  <span className="text-sm font-medium">{formatCents(amountCents)}</span>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
