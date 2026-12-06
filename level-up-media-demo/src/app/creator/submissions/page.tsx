import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { ListSearch } from "@/components/ui/list-search";
import { matchesSearch, parseSearch } from "@/lib/list-search";
import { SUB_STATUS_LABELS } from "@/lib/submission";
import { formatCents } from "@/lib/money";
import { formatAppDate } from "@/lib/timezone";

export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "success" | "secondary" | "warning" | "destructive"> = {
  APPROVED: "success",
  PENDING: "secondary",
  NEEDS_CHANGES: "warning",
  REJECTED: "destructive",
};

export default async function CreatorSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = parseSearch((await searchParams).q);

  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/creator/submissions");
  }

  const allSubmissions = await prisma.submission.findMany({
    where: { userId: session.user.id },
    include: { campaign: true, linkedAccount: true },
    orderBy: { submittedAt: "desc" },
  });
  // A creator's own videos are a short list, already loaded in full.
  const submissions = allSubmissions.filter((s) =>
    matchesSearch(q, s.campaign.brandName, s.captionUsed, s.postUrl, s.linkedAccount.handle),
  );

  const clipGroupIds = [
    ...new Set(submissions.map((s) => s.clipGroupId).filter((id) => id !== null)),
  ];
  const earningByClipGroup = new Map<string, { amountCents: number; viewsCounted: number }>();
  if (clipGroupIds.length > 0) {
    const earnings = await prisma.earning.findMany({
      where: { clipGroupId: { in: clipGroupIds } },
      select: { clipGroupId: true, amountCents: true, viewsCounted: true },
    });
    for (const e of earnings) {
      earningByClipGroup.set(e.clipGroupId, {
        amountCents: e.amountCents,
        viewsCounted: e.viewsCounted,
      });
    }
  }

  return (
    <div className="stagger-in flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h3">My submissions</h1>
        <div className="flex flex-wrap items-center gap-2">
          <ListSearch placeholder="Brand, caption or link" label="Search your videos" />
          <Button nativeButton={false} render={<Link href="/creator/submit" />}>
            Submit content
          </Button>
        </div>
      </div>

      <div className="stagger-in flex flex-col gap-4">
        {submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {q ? `No submitted videos match “${q}”.` : "You haven’t submitted anything yet."}
          </p>
        ) : (
          submissions.map((submission) => {
            const earning = submission.clipGroupId
              ? earningByClipGroup.get(submission.clipGroupId)
              : undefined;
            return (
              <div key={submission.id} className="flex flex-col gap-2 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <BrandBadge
                      logoUrl={submission.campaign.logoUrl}
                      brandName={submission.campaign.brandName}
                    />
                    {/* Nobody reviews a removed account's clips (the admin
                        queues skip them), so "Pending review" would wait
                        forever. Decided ones keep their real status. */}
                    {submission.linkedAccount.removedAt &&
                    (submission.status === "PENDING" || submission.status === "NEEDS_CHANGES") ? (
                      <Badge variant="secondary">Account removed · not reviewed</Badge>
                    ) : (
                      <Badge variant={STATUS_VARIANT[submission.status]}>
                        {SUB_STATUS_LABELS[submission.status]}
                      </Badge>
                    )}
                    {earning && (
                      <span className="text-sm font-medium">
                        {formatCents(earning.amountCents)}
                      </span>
                    )}
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {formatAppDate(submission.submittedAt)}
                  </span>
                </div>
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <PlatformIcon platform={submission.platform} className="size-4" />@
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
                  {earning && (
                    <span className="text-muted-foreground tabular-nums">
                      {earning.viewsCounted.toLocaleString()} views counted
                    </span>
                  )}
                </div>
                {submission.status === "REJECTED" && submission.rejectionReason && (
                  <p className="text-sm text-destructive">{submission.rejectionReason}</p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
