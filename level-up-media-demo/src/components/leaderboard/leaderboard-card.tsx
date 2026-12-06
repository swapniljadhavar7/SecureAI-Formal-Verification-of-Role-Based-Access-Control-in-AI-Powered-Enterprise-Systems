import { Trophy } from "lucide-react";
import { RankEmblem } from "@/components/rank/rank-badge";
import { formatViewsCompact } from "@/lib/insights";
import { cn } from "@/lib/utils";
import type { LeaderboardRow } from "@/lib/leaderboard";

/**
 * The whole field, small, beside the rest of the dashboard.
 *
 * Every creator with views in the window, best first -- not the viewer's
 * cohort, because the point of a glance is where you sit among everyone.
 * The viewer's own row is marked and pulled in if they'd otherwise be
 * below the fold.
 */
export function LeaderboardCard({
  rows,
  viewerId,
  limit = 5,
}: {
  rows: LeaderboardRow[];
  viewerId: string;
  limit?: number;
}) {
  const top = rows.slice(0, limit);
  const mine = rows.find((r) => r.userId === viewerId);
  const showMine = mine && !top.some((r) => r.userId === viewerId);

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-card ring-1 ring-foreground/10">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <Trophy className="size-4 text-muted-foreground" aria-hidden />
          Leaderboard
        </h2>
        <span className="text-xs text-muted-foreground">30 days</span>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nobody has views in the last 30 days yet. First post on the board takes it.
        </p>
      ) : (
        <ol className="flex flex-col">
          {top.map((r) => (
            <Row key={r.userId} row={r} isViewer={r.userId === viewerId} />
          ))}
          {showMine && (
            <>
              <li aria-hidden className="py-1 text-center text-xs text-muted-foreground">
                &middot;&middot;&middot;
              </li>
              <Row row={mine} isViewer />
            </>
          )}
        </ol>
      )}
    </section>
  );
}

function Row({ row, isViewer }: { row: LeaderboardRow; isViewer: boolean }) {
  return (
    <li
      className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", isViewer && "bg-accent/60")}
    >
      <span className="w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
        {row.rank}
      </span>
      <RankEmblem rank={row.tier} className="size-5 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-sm">
        {row.displayName}
        {isViewer && <span className="ml-1.5 text-xs text-muted-foreground">you</span>}
      </span>
      <span className="shrink-0 text-sm font-medium tabular-nums">
        {formatViewsCompact(row.views)}
      </span>
    </li>
  );
}
