import { redirect } from "next/navigation";
import { Trophy } from "lucide-react";
import { getSession } from "@/lib/session";
import { getLeaderboard } from "@/lib/leaderboard";
import { RANK_LABELS, RANK_ORDER } from "@/lib/rank";
import { CohortStrip, LeaderboardList, LeaderboardPodium } from "@/components/leaderboard/podium";
import { ClearFiltersAction, EmptyState } from "@/components/ui/empty-state";
import { ListSearch } from "@/components/ui/list-search";
import { matchesSearch, parseSearch } from "@/lib/list-search";
import type { CreatorRank } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

function parseTier(raw: string | undefined): CreatorRank | undefined {
  const upper = raw?.toUpperCase();
  return RANK_ORDER.find((r) => r === upper);
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tier?: string; q?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/login?callbackUrl=/creator/leaderboard");

  const { tier: tierRaw, q: qRaw } = await searchParams;
  const q = parseSearch(qRaw);
  const board = await getLeaderboard({ tier: parseTier(tierRaw), viewerId: session.user.id });
  const mine = board.rows.find((r) => r.userId === session.user.id);
  const ownBoard = board.viewerTier === board.tier;
  // Names only: a creator never sees anyone else's email.
  const matches = q ? board.rows.filter((r) => matchesSearch(q, r.displayName)) : [];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h3">{RANK_LABELS[board.tier]} creators</h1>
          <p className="text-muted-foreground">
            Views gained in the last 30 days
            {ownBoard
              ? ", among creators at your rank."
              : ` -- the ${RANK_LABELS[board.tier]} board.`}
            {mine ? ` You're #${mine.rank}.` : ""}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <CohortStrip
          cohorts={board.cohorts}
          active={board.tier}
          viewerTier={board.viewerTier}
          hrefFor={(t) =>
            `/creator/leaderboard?tier=${t.toLowerCase()}${q ? `&q=${encodeURIComponent(q)}` : ""}`
          }
        />
        <ListSearch placeholder="Search names" label="Search this board" />
      </div>

      {q ? (
        // A match keeps its real position; the podium is for the top three.
        matches.length > 0 ? (
          <LeaderboardList rows={matches} viewerId={session.user.id} hrefFor={() => null} />
        ) : (
          <EmptyState
            kind="no-results"
            title={`No one on the ${RANK_LABELS[board.tier]} board matches “${q}”`}
            description="Search looks at this board only. Try another rank above, or clear the search."
            action={
              <ClearFiltersAction href={`/creator/leaderboard?tier=${board.tier.toLowerCase()}`} />
            }
          />
        )
      ) : board.rows.length === 0 ? (
        <EmptyState
          kind="no-results"
          icon={Trophy}
          title={`No ${RANK_LABELS[board.tier]} creator has views this month yet`}
          description="The first tracked video in this cohort to pick up views takes the top spot."
        />
      ) : (
        <LeaderboardPodium rows={board.rows} viewerId={session.user.id} hrefFor={() => null} />
      )}
    </div>
  );
}
