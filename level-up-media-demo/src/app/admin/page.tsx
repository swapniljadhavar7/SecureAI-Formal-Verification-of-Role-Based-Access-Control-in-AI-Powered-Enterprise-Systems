import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  AtSign,
  ScrollText,
  FileText,
  Users,
  CheckCircle2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ON_LINKED_ACCOUNT } from "@/lib/submission-scope";
import { MobileMenuRows, AdminMobileMenu } from "@/components/layout/mobile-home-menu";
import { formatCents } from "@/lib/money";
import { formatRelative } from "@/lib/time";
import { getSubmissionHeatmap } from "@/lib/analytics";
import { ActivityHeatmap } from "@/components/charts/activity-heatmap";
import { QueueGame } from "@/components/admin/queue-game";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type QueueItem = {
  href: string;
  label: string;
  count: number;
  /** How many of those arrived in the last 24 hours. */
  fresh: number;
  /** One line on why it's waiting -- what the click will let you do. */
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "blocking" | "attention" | "quiet";
};

const TONE: Record<QueueItem["tone"], { badge: string; icon: string }> = {
  blocking: { badge: "bg-destructive text-white", icon: "text-destructive" },
  attention: { badge: "bg-warning text-primary-foreground", icon: "text-warning-foreground" },
  quiet: { badge: "bg-muted text-muted-foreground", icon: "text-muted-foreground" },
};

/**
 * The one thing on this page is the number of things waiting. An admin
 * screenshots it to say "cleared it" or "look what I'm facing" -- either
 * way the count is the message, so it's enormous and everything else is a
 * list beneath it. Ordering: anything stopping money or people (errors,
 * unverified accounts) outranks review work, which outranks applications.
 */
export default async function AdminOverview() {
  const dayAgo = new Date();
  dayAgo.setDate(dayAgo.getDate() - 1);
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  const distinctPendingClips = (since?: Date) =>
    prisma.submission
      .findMany({
        where: {
          status: "PENDING",
          clipGroupId: { not: null },
          ...ON_LINKED_ACCOUNT,
          ...(since ? { submittedAt: { gte: since } } : {}),
        },
        select: { clipGroupId: true },
        distinct: ["clipGroupId"],
      })
      .then((rows) => rows.length);

  const [
    errorsLast24h,
    unverifiedAccounts,
    unverifiedFresh,
    pendingClips,
    pendingClipsFresh,
    pendingApplications,
    pendingApplicationsFresh,
    activeCampaigns,
    totalEarned,
    lastReview,
    lastDecision,
    heatmap,
  ] = await Promise.all([
    prisma.activityLog.count({ where: { kind: "ERROR", createdAt: { gte: dayAgo } } }),
    prisma.linkedAccount.count({ where: { verified: false, removedAt: null } }),
    prisma.linkedAccount.count({
      where: { verified: false, removedAt: null, createdAt: { gte: dayAgo } },
    }),
    distinctPendingClips(),
    distinctPendingClips(dayAgo),
    prisma.campaignEnrollment.count({ where: { status: "APPLIED" } }),
    prisma.campaignEnrollment.count({ where: { status: "APPLIED", appliedAt: { gte: dayAgo } } }),
    prisma.campaign.count({ where: { status: "ACTIVE" } }),
    prisma.earning.aggregate({ _sum: { amountCents: true } }),
    prisma.submission.findFirst({
      where: { reviewedAt: { not: null } },
      orderBy: { reviewedAt: "desc" },
      select: { reviewedAt: true },
    }),
    prisma.campaignEnrollment.findFirst({
      where: { decidedAt: { not: null } },
      orderBy: { decidedAt: "desc" },
      select: { decidedAt: true },
    }),
    getSubmissionHeatmap({ since: ninetyDaysAgo }),
  ]);
  const recent = await prisma.activityLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { message: true, createdAt: true },
  });

  const queue: QueueItem[] = [
    {
      href: "/admin/logs?kind=ERROR",
      label: "Errors in the last 24 hours",
      count: errorsLast24h,
      fresh: errorsLast24h,
      detail: "Something broke for a creator. Details are in the log.",
      icon: AlertTriangle,
      tone: "blocking",
    },
    {
      href: "/admin/accounts",
      label: "Accounts waiting for verification",
      count: unverifiedAccounts,
      fresh: unverifiedFresh,
      detail: "Creators can only submit from an account once you confirm the handle is theirs.",
      icon: AtSign,
      tone: "blocking",
    },
    {
      href: "/admin/submissions",
      label: "Submissions waiting for review",
      count: pendingClips,
      fresh: pendingClipsFresh,
      detail: "Enter the view count to approve, or reject.",
      icon: FileText,
      tone: "attention",
    },
    {
      href: "/admin/creators",
      label: "Campaign applications",
      count: pendingApplications,
      fresh: pendingApplicationsFresh,
      detail: "New creators asking to join a campaign.",
      icon: Users,
      tone: "quiet",
    },
  ];

  const open = queue.filter((q) => q.count > 0);
  const clear = queue.filter((q) => q.count === 0);
  const total = open.reduce((n, q) => n + q.count, 0);
  const fresh = open.reduce((n, q) => n + q.fresh, 0);

  const clearSince = [lastReview?.reviewedAt, lastDecision?.decidedAt]
    .filter((d): d is Date => d instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())[0];

  return (
    <div className="flex flex-col gap-8">
      {/* The number. */}
      <section className="flex flex-col gap-1">
        {total > 0 ? (
          <>
            <h1 className="text-h1 font-sans tabular-nums">
              {total}
              <span className="ml-3 text-2xl font-normal text-muted-foreground sm:text-3xl">
                to review
              </span>
            </h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              {fresh > 0 ? `since yesterday +${fresh}` : "nothing new since yesterday"}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-h1">Nothing waiting</h1>
            <p className="text-sm text-muted-foreground">
              {clearSince ? `Clear since ${formatRelative(clearSince)}.` : "Every queue is clear."}
            </p>
          </>
        )}
      </section>

      {open.length > 0 ? (
        <ol className="stagger-in flex flex-col divide-y rounded-xl border">
          {open.map((item) => {
            const Icon = item.icon;
            const tone = TONE[item.tone];
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-muted/50"
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                      tone.badge,
                    )}
                  >
                    {item.count}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2 font-medium">
                      <Icon className={cn("size-4 shrink-0", tone.icon)} />
                      {item.label}
                      {item.fresh > 0 && item.tone !== "blocking" && (
                        <span className="text-xs font-normal text-muted-foreground tabular-nums">
                          +{item.fresh} today
                        </span>
                      )}
                    </span>
                    <span className="text-sm text-muted-foreground">{item.detail}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <QueueGame />
      )}

      {clear.length > 0 && open.length > 0 && (
        <p className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
          {clear.map((item) => (
            <span key={item.href} className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-success" />
              {item.label.toLowerCase()}: clear
            </span>
          ))}
        </p>
      )}

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-h5">When the queue fills</h2>
        </div>
        <ActivityHeatmap grid={heatmap} unit="posts" />
      </section>

      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span>
          <span className="font-medium text-foreground tabular-nums">{activeCampaigns}</span> active
          campaign{activeCampaigns === 1 ? "" : "s"}
        </span>
        <span>
          <span className="font-medium text-foreground tabular-nums">
            {formatCents(totalEarned._sum.amountCents ?? 0)}
          </span>{" "}
          earned by creators
        </span>
      </p>

      {/* On a phone this page is the menu: what needs doing is above,
          what happened lately is next, and every section is a row. */}
      <MobileMenuRows
        title="Recent"
        rows={recent.map((r) => ({
          href: "/admin/logs",
          label: r.message,
          icon: ScrollText,
          hint: formatRelative(r.createdAt),
        }))}
      />
      <AdminMobileMenu />
    </div>
  );
}
