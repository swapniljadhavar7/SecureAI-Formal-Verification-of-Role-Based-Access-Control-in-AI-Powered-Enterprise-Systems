import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { RemoveFromCampaignButton } from "@/components/creators/remove-from-campaign-button";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { CopyButton } from "@/components/ui/copy-button";
import { CreatorTrialTag } from "@/components/users/creator-trial-tag";
import { trialSummariesFor } from "@/lib/trial-server";
import { RankBadge } from "@/components/rank/rank-badge";
import { getStandingsForUsers } from "@/lib/creator-progress";
import { EditCreatorProfileDialog } from "@/components/users/edit-creator-profile-dialog";
import { SuspendCreatorButton } from "@/components/users/suspend-creator-button";
import { EditAccountDialog } from "@/components/accounts/edit-account-dialog";
import { AdminRemoveAccountButton } from "@/components/accounts/admin-remove-account-button";
import { DeleteSubmissionButton } from "@/components/submissions/delete-submission-button";
import { UGC_EXPERIENCE_LABELS, VIEWS_GENERATED_LABELS } from "@/lib/creator-profile";
import { SUB_STATUS_LABELS } from "@/lib/submission";
import { ENROLL_STATUS_LABELS } from "@/lib/enrollment";
import { formatCents } from "@/lib/money";
import { formatAppDate } from "@/lib/timezone";

export const dynamic = "force-dynamic";

const ENROLL_STATUS_VARIANT: Record<string, "success" | "secondary" | "warning" | "destructive"> = {
  APPROVED: "success",
  APPLIED: "secondary",
  REJECTED: "destructive",
  REMOVED: "destructive",
};

const SUB_STATUS_VARIANT: Record<string, "success" | "secondary" | "warning" | "destructive"> = {
  APPROVED: "success",
  PENDING: "secondary",
  NEEDS_CHANGES: "warning",
  REJECTED: "destructive",
};

function LinkList({ label, urls }: { label: string; urls: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-overline text-muted-foreground">{label}</p>
      {urls.length === 0 ? (
        <p className="text-sm">--</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {urls.map((url, i) => (
            <li key={i}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm break-all underline underline-offset-4"
              >
                {url}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function AdminCreatorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id, role: "CREATOR" },
  });
  if (!user) {
    notFound();
  }

  const [standing, trialSummary] = await Promise.all([
    getStandingsForUsers([id]).then((m) => m.get(id) ?? null),
    trialSummariesFor([id]).then((m) => m.get(id)),
  ]);

  const [enrollments, accounts, submissions, earningsAgg] = await Promise.all([
    prisma.campaignEnrollment.findMany({
      where: { userId: id },
      include: { campaign: { select: { id: true, brandName: true, logoUrl: true } } },
      orderBy: { appliedAt: "desc" },
    }),
    prisma.linkedAccount.findMany({
      where: { userId: id },
      include: { campaign: { select: { brandName: true, logoUrl: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.submission.findMany({
      where: { userId: id },
      include: { campaign: { select: { brandName: true, logoUrl: true } } },
      orderBy: { submittedAt: "desc" },
      take: 25,
    }),
    prisma.earning.aggregate({
      where: { userId: id },
      _sum: { amountCents: true, viewsCounted: true },
    }),
  ]);

  const clipGroupIds = [
    ...new Set(submissions.map((s) => s.clipGroupId).filter((cid) => cid !== null)),
  ];
  const earningByClipGroup = new Map<string, number>();
  if (clipGroupIds.length > 0) {
    const earnings = await prisma.earning.findMany({
      where: { clipGroupId: { in: clipGroupIds } },
      select: { clipGroupId: true, amountCents: true },
    });
    for (const e of earnings) earningByClipGroup.set(e.clipGroupId, e.amountCents);
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <CreatorAvatar
            displayName={user.displayName}
            avatarUrl={user.avatarUrl}
            className="size-12 text-sm"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-h3 break-words">{user.displayName}</h1>
            {/* A long address breaks rather than pushing a phone screen sideways. */}
            <p className="flex min-w-0 items-center gap-1 text-muted-foreground">
              <span className="min-w-0 break-all">{user.email}</span>
              <CopyButton value={user.email} label="Copy email" />
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <RankBadge rank={standing?.rank.rank ?? "ROOKIE"} />
              <CreatorTrialTag summary={trialSummary} />
              <span className="text-xs text-muted-foreground tabular-nums">
                Virality {standing?.virality.score ?? 0}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user.suspendedAt && <Badge variant="destructive">Suspended</Badge>}
          <Badge variant="secondary">{user.tier}</Badge>
          <EditCreatorProfileDialog
            profile={{
              userId: user.id,
              displayName: user.displayName,
              country: user.country,
              age: user.age,
              gender: user.gender,
              niches: user.niches,
            }}
          />
          <SuspendCreatorButton userId={user.id} suspended={!!user.suspendedAt} />
        </div>
      </div>

      <div className="stagger-in grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-0">
            <p className="text-sm text-muted-foreground">Total earnings</p>
          </CardHeader>
          <CardContent>
            <p className="text-h3">{formatCents(earningsAgg._sum.amountCents ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0">
            <p className="text-sm text-muted-foreground">Total views</p>
          </CardHeader>
          <CardContent>
            <p className="text-h3">{(earningsAgg._sum.viewsCounted ?? 0).toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0">
            <p className="text-sm text-muted-foreground">Campaigns joined</p>
          </CardHeader>
          <CardContent>
            <p className="text-h3">{enrollments.filter((e) => e.status === "APPROVED").length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0">
            <p className="text-sm text-muted-foreground">Linked accounts</p>
          </CardHeader>
          <CardContent>
            <p className="text-h3">{accounts.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <p className="text-sm font-medium">Profile</p>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="flex flex-col gap-1">
            <p className="text-overline text-muted-foreground">Location</p>
            <p className="text-sm">{user.country ?? "--"}</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-overline text-muted-foreground">Age</p>
            <p className="text-sm">{user.age ?? "--"}</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-overline text-muted-foreground">Gender</p>
            <p className="text-sm">{user.gender ?? "--"}</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-overline text-muted-foreground">Niches</p>
            <p className="text-sm">{user.niches.length > 0 ? user.niches.join(", ") : "--"}</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-overline text-muted-foreground">Joined</p>
            <p className="text-sm">{formatAppDate(user.createdAt)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <p className="text-sm font-medium">Background</p>
          {user.onboardedAt ? (
            <Badge variant="success">Completed {formatAppDate(user.onboardedAt)}</Badge>
          ) : (
            <Badge variant="secondary">Onboarding not done</Badge>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <p className="text-overline text-muted-foreground">Time doing UGC</p>
              <p className="text-sm">
                {user.ugcExperience ? UGC_EXPERIENCE_LABELS[user.ugcExperience] : "--"}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-overline text-muted-foreground">Views generated</p>
              <p className="text-sm">
                {user.viewsGenerated ? VIEWS_GENERATED_LABELS[user.viewsGenerated] : "--"}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-overline text-muted-foreground">Portfolio</p>
              {user.portfolioUrl ? (
                <a
                  href={user.portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-sm underline underline-offset-4"
                >
                  {user.portfolioUrl}
                </a>
              ) : (
                <p className="text-sm">--</p>
              )}
            </div>
          </div>

          <LinkList label="Most viral videos" urls={user.viralVideoUrls} />
          <LinkList label="Most successful accounts" urls={user.topAccountUrls} />
        </CardContent>
      </Card>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Linked accounts ({accounts.length})</h2>
        {accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No accounts linked yet.</p>
        ) : (
          accounts.map((account) => (
            <div
              key={account.id}
              className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 ${
                account.removedAt ? "opacity-50" : ""
              }`}
            >
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <PlatformIcon platform={account.platform} className="size-5" />
                  {account.removedAt ? (
                    <Badge variant="secondary">Removed</Badge>
                  ) : (
                    <Badge variant={account.verified ? "success" : "secondary"}>
                      {account.verified ? "Verified" : "Pending verification"}
                    </Badge>
                  )}
                  <span className="text-sm text-muted-foreground">for</span>
                  <BrandBadge
                    logoUrl={account.campaign.logoUrl}
                    brandName={account.campaign.brandName}
                    imageClassName="size-5"
                  />
                </div>
                <a
                  href={account.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm break-all text-muted-foreground underline underline-offset-4"
                >
                  @{account.handle}
                </a>
              </div>
              {!account.removedAt && (
                <div className="flex items-center gap-2">
                  <EditAccountDialog
                    accountId={account.id}
                    handle={account.handle}
                    profileUrl={account.profileUrl}
                  />
                  <AdminRemoveAccountButton accountId={account.id} />
                </div>
              )}
            </div>
          ))
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Campaign applications ({enrollments.length})</h2>
        {enrollments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No applications yet.</p>
        ) : (
          enrollments.map((enrollment) => (
            <div
              key={enrollment.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4"
            >
              <BrandBadge
                logoUrl={enrollment.campaign.logoUrl}
                brandName={enrollment.campaign.brandName}
              />
              <div className="flex items-center gap-3">
                <Badge variant={ENROLL_STATUS_VARIANT[enrollment.status]}>
                  {ENROLL_STATUS_LABELS[enrollment.status]}
                </Badge>
                {(enrollment.status === "APPROVED" || enrollment.status === "REMOVED") && (
                  <RemoveFromCampaignButton
                    enrollmentId={enrollment.id}
                    removed={enrollment.status === "REMOVED"}
                  />
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Recent submissions ({submissions.length})</h2>
        {submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No submissions yet.</p>
        ) : (
          submissions.map((submission) => {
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
                    <PlatformIcon platform={submission.platform} className="size-5" />
                    <Badge variant={SUB_STATUS_VARIANT[submission.status]}>
                      {SUB_STATUS_LABELS[submission.status]}
                    </Badge>
                  </div>
                  <a
                    href={submission.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-muted-foreground underline underline-offset-4"
                  >
                    View post
                  </a>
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
