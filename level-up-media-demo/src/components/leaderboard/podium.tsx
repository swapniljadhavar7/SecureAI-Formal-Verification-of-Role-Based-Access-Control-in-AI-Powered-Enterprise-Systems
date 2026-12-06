import Link from "next/link";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { RankBadge, RankEmblem } from "@/components/rank/rank-badge";
import { formatViewsCompact } from "@/lib/insights";
import { CountUp } from "@/components/motion/count-up";
import { RANK_LABELS } from "@/lib/rank";
import { cn } from "@/lib/utils";
import type { Leaderboard, LeaderboardRow } from "@/lib/leaderboard";
import type { CreatorRank } from "@/generated/prisma/client";

const MEDAL: Record<number, { label: string; className: string }> = {
  1: { label: "1st", className: "tier-badge-gold" },
  2: { label: "2nd", className: "tier-badge-silver" },
  3: { label: "3rd", className: "tier-badge-bronze" },
};

function Medal({ rank }: { rank: number }) {
  const medal = MEDAL[rank];
  return (
    <span
      className={cn(
        "tier-badge inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-semibold",
        medal.className,
      )}
    >
      {medal.label}
    </span>
  );
}

function gapLine(first: LeaderboardRow, second: LeaderboardRow | undefined): string {
  if (!second || second.views <= 0) return "Nobody else in this cohort has views this month yet.";
  const ratio = first.views / second.views;
  if (ratio >= 1.05) return `${ratio.toFixed(1)}× the next creator.`;
  return `${formatViewsCompact(first.views - second.views)} views ahead of the next creator.`;
}

function Name({
  row,
  href,
  isViewer,
  className,
}: {
  row: LeaderboardRow;
  href: string | null;
  isViewer: boolean;
  className?: string;
}) {
  const inner = (
    <>
      {row.displayName}
      {isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}
    </>
  );
  return href ? (
    <Link href={href} className={cn("underline-offset-4 hover:underline", className)}>
      {inner}
    </Link>
  ) : (
    <span className={className}>{inner}</span>
  );
}

/**
 * The cohort strip: every rank as an emblem with its headcount, the one
 * being shown selected. A league picker, so a creator sees the board they
 * compete on and can peek at the ones above.
 */
export function CohortStrip({
  cohorts,
  active,
  hrefFor,
  viewerTier,
}: {
  cohorts: Leaderboard["cohorts"];
  active: CreatorRank;
  hrefFor: (tier: CreatorRank) => string;
  viewerTier: CreatorRank | null;
}) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Rank cohorts">
      {cohorts.map((c) => {
        const isActive = c.tier === active;
        return (
          <Link
            key={c.tier}
            href={hrefFor(c.tier)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
              isActive ? "border-brand-400 bg-brand-100 font-medium" : "hover:bg-muted",
              c.count === 0 && !isActive && "text-muted-foreground",
            )}
          >
            <RankEmblem rank={c.tier} className="size-4" locked={c.count === 0} />
            {RANK_LABELS[c.tier]}
            <span className="text-xs text-muted-foreground tabular-nums">{c.count}</span>
            {viewerTier === c.tier && <span className="text-xs text-muted-foreground">· you</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Whoever is #1 in the cohort, and by how much. The leader gets the top of
 * the screen; #2 and #3 stand beside each other at half size; from #4 on
 * it's a divided list of exactly four things: place, name, virality, views.
 */
export function LeaderboardPodium({
  rows,
  viewerId,
  hrefFor,
  showEmail = false,
}: {
  rows: LeaderboardRow[];
  viewerId: string | null;
  /** Where a name links, or null for no link. */
  hrefFor: (row: LeaderboardRow) => string | null;
  showEmail?: boolean;
}) {
  const [first, second, third, ...rest] = rows;
  if (!first) return null;

  return (
    <div className="flex flex-col gap-8">
      <section
        className={cn(
          "flex flex-col items-center gap-6 rounded-2xl border p-6 text-center sm:flex-row sm:items-center sm:gap-8 sm:text-left",
          first.userId === viewerId && "border-brand-300 bg-brand-50",
        )}
      >
        <CreatorAvatar
          displayName={first.displayName}
          avatarUrl={first.avatarUrl}
          className="size-24 text-2xl"
        />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:items-start">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Medal rank={1} />
            <RankBadge rank={first.tier} />
          </div>
          <Name
            row={first}
            href={hrefFor(first)}
            isViewer={first.userId === viewerId}
            className="text-h4"
          />
          {showEmail && <p className="text-sm text-muted-foreground">{first.email}</p>}
          <p className="text-h1 tabular-nums">
            <CountUp value={first.views} format="views" />
            <span className="ml-2 text-base font-normal text-muted-foreground">
              views this month
            </span>
          </p>
          <p className="text-sm text-muted-foreground">{gapLine(first, second)}</p>
          {first.nextRankLine && (
            <p className="text-sm text-muted-foreground tabular-nums">{first.nextRankLine}</p>
          )}
        </div>
        <div className="flex flex-col items-center">
          <span className="text-h2 tabular-nums">
            <CountUp value={first.virality} />
          </span>
          <span className="text-overline text-muted-foreground">Virality</span>
        </div>
      </section>

      {(second || third) && (
        <section className="grid gap-4 sm:grid-cols-2">
          {[second, third].map(
            (row, i) =>
              row && (
                <div
                  key={row.userId}
                  className={cn(
                    // min-w-0: a grid item won't shrink below its content without
                    // it, and at 320px that pushed the page 15px sideways.
                    "flex min-w-0 items-center gap-4 rounded-xl border p-4",
                    row.userId === viewerId && "border-brand-300 bg-brand-50",
                  )}
                >
                  <CreatorAvatar
                    displayName={row.displayName}
                    avatarUrl={row.avatarUrl}
                    className="size-12 text-sm"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Medal rank={i + 2} />
                    <Name
                      row={row}
                      href={hrefFor(row)}
                      isViewer={row.userId === viewerId}
                      className="truncate font-medium"
                    />
                    <p className="text-h3 tabular-nums">
                      <CountUp value={row.views} format="views" />
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        views
                      </span>
                    </p>
                    {row.nextRankLine && (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {row.nextRankLine}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-h4 font-sans tabular-nums">
                      <CountUp value={row.virality} />
                    </span>
                    <span className="text-overline text-muted-foreground">Virality</span>
                  </div>
                </div>
              ),
          )}
        </section>
      )}

      {rest.length > 0 && (
        <LeaderboardList rows={rest} viewerId={viewerId} hrefFor={hrefFor} showEmail={showEmail} />
      )}
    </div>
  );
}

/**
 * Rows as a ranked list: everything below the podium, and every match when
 * a board is searched -- a match keeps its real position rather than taking
 * a medal.
 */
export function LeaderboardList({
  rows,
  viewerId,
  hrefFor,
  showEmail = false,
}: {
  rows: LeaderboardRow[];
  viewerId: string | null;
  hrefFor: (row: LeaderboardRow) => string | null;
  showEmail?: boolean;
}) {
  return (
    <ol className="flex flex-col divide-y rounded-xl border">
      <li
        className="text-overline flex items-center gap-4 px-4 py-2 text-muted-foreground"
        aria-hidden
      >
        <span className="w-6" />
        <span className="size-9" />
        <span className="min-w-0 flex-1">Creator</span>
        <span className="w-14 text-right">Virality</span>
        <span className="w-16 text-right">Views</span>
      </li>
      {rows.map((row) => {
        const isViewer = row.userId === viewerId;
        return (
          <li
            key={row.userId}
            className={cn("flex items-center gap-4 px-4 py-3", isViewer && "bg-brand-50")}
          >
            <span className="w-6 text-right text-sm text-muted-foreground tabular-nums">
              {row.rank}
            </span>
            <CreatorAvatar displayName={row.displayName} avatarUrl={row.avatarUrl} />
            <div className="flex min-w-0 flex-1 flex-col">
              <Name
                row={row}
                href={hrefFor(row)}
                isViewer={isViewer}
                className="truncate font-medium"
              />
              {showEmail && (
                <span className="truncate text-xs text-muted-foreground">{row.email}</span>
              )}
              {row.nextRankLine && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {row.nextRankLine}
                </span>
              )}
            </div>
            <span className="w-14 text-right text-sm font-medium tabular-nums">
              <CountUp value={row.virality} />
            </span>
            <span className="w-16 text-right text-sm tabular-nums">
              <CountUp value={row.views} format="views" />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
