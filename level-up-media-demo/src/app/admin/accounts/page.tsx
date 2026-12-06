import { prisma } from "@/lib/prisma";
import { CreatorAccountCards } from "@/components/accounts/creator-account-cards";
import { getStandingsForUsers } from "@/lib/creator-progress";
import { ClearFiltersAction, EmptyState } from "@/components/ui/empty-state";
import { ListSearch } from "@/components/ui/list-search";
import { parseSearch, textMatch } from "@/lib/list-search";

// Admin review data must always be fresh; nothing here is safe to prerender.
export const dynamic = "force-dynamic";

const CREATOR_FIELDS = {
  id: true,
  displayName: true,
  email: true,
  avatarUrl: true,
  ugcExperience: true,
  viewsGenerated: true,
} as const;

export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = parseSearch((await searchParams).q);
  const accounts = await prisma.linkedAccount.findMany({
    where: {
      removedAt: null,
      // The handle, or the creator it belongs to.
      ...(q
        ? {
            OR: [
              { handle: textMatch(q) },
              { user: { displayName: textMatch(q) } },
              { user: { email: textMatch(q) } },
              { campaign: { brandName: textMatch(q) } },
            ],
          }
        : {}),
    },
    include: {
      user: { select: CREATOR_FIELDS },
      campaign: { select: { brandName: true, logoUrl: true } },
    },
    orderBy: [{ verified: "asc" }, { createdAt: "asc" }],
  });

  const standings = await getStandingsForUsers([...new Set(accounts.map((a) => a.user.id))]);
  const ranks = new Map([...standings].map(([id, s]) => [id, s.rank.rank]));

  // Counted across everything, not just what a search shows.
  const awaiting = await prisma.linkedAccount.count({
    where: { removedAt: null, verified: false },
  });

  return (
    <div className="stagger-in flex flex-col gap-8">
      <div>
        <h1 className="text-h3">Linked accounts</h1>
        <p className="text-muted-foreground">
          Verify that a creator actually owns the accounts they linked. Click a platform mark to
          open the profile.
          {awaiting > 0 && ` ${awaiting} still waiting.`}
        </p>
      </div>

      <ListSearch placeholder="Handle, creator or brand" label="Search linked accounts" />

      {q && accounts.length === 0 ? (
        <EmptyState
          kind="no-results"
          title={`No accounts match “${q}”`}
          description="Search covers handles, creators' names and emails, and campaign brands."
          action={<ClearFiltersAction href="/admin/accounts" />}
        />
      ) : (
        <CreatorAccountCards accounts={accounts} ranks={ranks} />
      )}
    </div>
  );
}
