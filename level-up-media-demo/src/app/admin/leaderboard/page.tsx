import { Trophy } from "lucide-react";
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

export default async function AdminLeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tier?: string; q?: string }>;
}) {
  const { tier: tierRaw, q: qRaw } = await searchParams;
  const q = parseSearch(qRaw);
  const board = await getLeaderboard({ tier: parseTier(tierRaw) });
  const matches = q ? board.rows.filter((r) => matchesSearch(q, r.displayName, r.email)) : [];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-h3">{RANK_LABELS[board.tier]} creators</h1>
        <p className="text-muted-foreground">
          Each rank competes on its own board -- views gained in the last 30 days.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <CohortStrip
          cohorts={board.cohorts}
          active={board.tier}
          viewerTier={null}
          hrefFor={(t) =>
            `/admin/leaderboard?tier=${t.toLowerCase()}${q ? `&q=${encodeURIComponent(q)}` : ""}`
          }
        />
        <ListSearch placeholder="Name or email" label="Search this board" />
      </div>

      {q ? (
        // A match keeps its real position; the podium is for the top three.
        matches.length > 0 ? (
          <LeaderboardList
            rows={matches}
            viewerId={null}
            hrefFor={(row) => `/admin/creators/${row.userId}`}
            showEmail
          />
        ) : (
          <EmptyState
            kind="no-results"
            title={`No one on the ${RANK_LABELS[board.tier]} board matches “${q}”`}
            description="Search looks at this board only. Try another rank above, or clear the search."
            action={
              <ClearFiltersAction href={`/admin/leaderboard?tier=${board.tier.toLowerCase()}`} />
            }
          />
        )
      ) : board.rows.length === 0 ? (
        <EmptyState
          kind="no-results"
          icon={Trophy}
          title={`No ${RANK_LABELS[board.tier]} creator has views this month`}
          description="Once tracked videos in this cohort pick up views, creators rank here."
        />
      ) : (
        <LeaderboardPodium
          rows={board.rows}
          viewerId={null}
          hrefFor={(row) => `/admin/creators/${row.userId}`}
          showEmail
        />
      )}
    </div>
  );
}
