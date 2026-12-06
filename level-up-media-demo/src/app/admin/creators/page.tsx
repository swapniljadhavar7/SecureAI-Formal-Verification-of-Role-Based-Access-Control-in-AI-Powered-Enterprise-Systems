import Link from "next/link";
import { Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { ClearFiltersAction, EmptyState } from "@/components/ui/empty-state";
import { DecideEnrollmentButtons } from "@/components/creators/decide-enrollment-buttons";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { RankBadge } from "@/components/rank/rank-badge";
import { getStandingsForUsers } from "@/lib/creator-progress";
import { possibleDuplicates } from "@/lib/email-address-server";
import { PossibleDuplicateNote } from "@/components/creators/possible-duplicate-note";
import { matchesTrialFilter, parseTrialFilter, trialSummariesFor } from "@/lib/trial-server";
import { CreatorTrialTag, TrialFilterTabs } from "@/components/users/creator-trial-tag";
import { SortSelect } from "@/components/ui/sort-select";
import { parseSort, compareBy } from "@/lib/sort";
import { ListSearch } from "@/components/ui/list-search";
import { parseSearch, textMatch } from "@/lib/list-search";

export const dynamic = "force-dynamic";

const SORT_OPTIONS = [
  { value: "createdAt-desc", label: "Newest first" },
  { value: "createdAt-asc", label: "Oldest first" },
  { value: "displayName-asc", label: "Name A–Z" },
  { value: "viewsGenerated-desc", label: "Most views" },
  { value: "ugcExperience-desc", label: "Most experience" },
  { value: "accounts-desc", label: "Most accounts" },
];

// Enum ordering: Prisma sorts enums alphabetically, which puts UNDER_1M
// before UNDER_500K. Ranked by hand so "most views" means most views.
const VIEWS_RANK = { OVER_2M: 4, UNDER_2M: 3, UNDER_1M: 2, UNDER_500K: 1 } as const;
const EXPERIENCE_RANK = {
  OVER_6_MONTHS: 4,
  UNDER_6_MONTHS: 3,
  UNDER_3_MONTHS: 2,
  UNDER_1_MONTH: 1,
} as const;

export default async function AdminCreatorsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; trial?: string; q?: string }>;
}) {
  const { sort: sortRaw, trial: trialRaw, q: qRaw } = await searchParams;
  const q = parseSearch(qRaw);
  const trialFilter = parseTrialFilter(trialRaw);
  const sort = parseSort(
    sortRaw,
    ["createdAt", "displayName", "viewsGenerated", "ugcExperience", "accounts"] as const,
    { field: "createdAt", dir: "desc" },
  );

  const [pendingEnrollments, unsorted] = await Promise.all([
    prisma.campaignEnrollment.findMany({
      where: { status: "APPLIED" },
      include: { campaign: true, user: true },
      orderBy: { appliedAt: "asc" },
    }),
    prisma.user.findMany({
      where: {
        role: "CREATOR",
        // Name, email, or the handle of any account they've linked.
        ...(q
          ? {
              OR: [
                { displayName: textMatch(q) },
                { email: textMatch(q) },
                { accounts: { some: { handle: textMatch(q) } } },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { accounts: true, enrollments: true } },
      },
    }),
  ]);

  const [standings, trialSummaries, duplicates] = await Promise.all([
    getStandingsForUsers(unsorted.map((c) => c.id)),
    trialSummariesFor(unsorted.map((c) => c.id)),
    possibleDuplicates([...new Set(pendingEnrollments.map((e) => e.user.id))]),
  ]);

  // Filtered before sorting, so the sort runs over what is actually shown.
  const visible = unsorted.filter((c) => matchesTrialFilter(trialFilter, trialSummaries.get(c.id)));

  const creators = [...visible].sort(
    compareBy((c) => {
      switch (sort.field) {
        case "displayName":
          return c.displayName.toLowerCase();
        case "viewsGenerated":
          return c.viewsGenerated ? VIEWS_RANK[c.viewsGenerated] : 0;
        case "ugcExperience":
          return c.ugcExperience ? EXPERIENCE_RANK[c.ugcExperience] : 0;
        case "accounts":
          return c._count.accounts;
        default:
          return c.createdAt;
      }
    }, sort.dir),
  );

  return (
    <div className="stagger-in flex flex-col gap-8">
      <div>
        <h1 className="text-h3">Creators</h1>
        <p className="text-muted-foreground">
          Review campaign applications and manage your creator roster.
        </p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Pending applications ({pendingEnrollments.length})</h2>
        {pendingEnrollments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No applications waiting on review.</p>
        ) : (
          pendingEnrollments.map((enrollment) => (
            <div
              key={enrollment.id}
              className="flex items-center justify-between gap-4 rounded-lg border p-4"
            >
              <div className="flex flex-col gap-1">
                <Link
                  href={`/admin/creators/${enrollment.user.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {enrollment.user.displayName}
                </Link>
                <span className="text-sm text-muted-foreground">{enrollment.user.email}</span>
                <span className="text-sm">
                  Applied to <span className="font-medium">{enrollment.campaign.brandName}</span>
                </span>
                <PossibleDuplicateNote duplicates={duplicates.get(enrollment.user.id) ?? []} />
              </div>
              <DecideEnrollmentButtons enrollmentId={enrollment.id} />
            </div>
          ))
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h4">Creator roster ({creators.length})</h2>
          <SortSelect options={SORT_OPTIONS} defaultValue="createdAt-desc" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <TrialFilterTabs
            active={trialFilter}
            basePath="/admin/creators"
            params={{ sort: sortRaw, q: q ?? undefined }}
          />
          <ListSearch placeholder="Name, email or handle" label="Search creators" />
        </div>
        {creators.length === 0 && q ? (
          <EmptyState
            kind="no-results"
            title={`No creators match “${q}”`}
            description="Search covers names, emails and the handles of linked accounts."
            action={<ClearFiltersAction href="/admin/creators" />}
          />
        ) : creators.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No creators yet"
            description="Creators appear here once their account exists. In this demo, accounts come from the seed script."
          />
        ) : (
          <div className="flex flex-col divide-y overflow-hidden rounded-lg border">
            {creators.map((creator) => (
              <Link
                key={creator.id}
                href={`/admin/creators/${creator.id}`}
                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-muted/50"
              >
                <div className="flex items-center gap-3">
                  <CreatorAvatar displayName={creator.displayName} avatarUrl={creator.avatarUrl} />
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{creator.displayName}</span>
                      <RankBadge rank={standings.get(creator.id)?.rank.rank ?? "ROOKIE"} />
                      <span className="text-xs text-muted-foreground tabular-nums">
                        Virality {standings.get(creator.id)?.virality.score ?? 0}
                      </span>
                      <CreatorTrialTag summary={trialSummaries.get(creator.id)} />
                      {creator.suspendedAt && <Badge variant="destructive">Suspended</Badge>}
                    </div>
                    <span className="text-sm text-muted-foreground">{creator.email}</span>
                  </div>
                </div>
                <div className="text-right text-sm tabular-nums text-muted-foreground">
                  <p>{creator._count.accounts} linked accounts</p>
                  <p>{creator._count.enrollments} campaign applications</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
