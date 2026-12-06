"use client";

import { useState } from "react";
import { ChevronDown, Info, Lock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RankEmblem, RANK_CLASS } from "@/components/rank/rank-badge";
import {
  RANK_BENEFITS,
  RANK_LABELS,
  RANK_ORDER,
  formatMetric,
  type RankStanding,
} from "@/lib/rank";
import { cn } from "@/lib/utils";

/**
 * Rank, at the top of the page, in one line.
 *
 * The explaining lives behind the "i" -- what this rank unlocks, what the
 * next one adds, how far off it is, and the whole ladder. None of that
 * earns permanent space on a page whose job is the money; all of it is
 * one tap away.
 */
export function RankStrip({ standing, className }: { standing: RankStanding; className?: string }) {
  const next = standing.next;

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <RankEmblem rank={standing.rank} className="size-9 shrink-0 drop-shadow-sm" />
      <div className="flex items-baseline gap-2">
        <span className="text-overline text-muted-foreground">Your rank</span>
        <span
          className={cn("text-h4", RANK_CLASS[standing.rank])}
          style={{ color: "var(--rank-ink)" }}
        >
          {standing.label}
        </span>
      </div>

      <Popover>
        <PopoverTrigger
          aria-label={`What ${standing.label} gets you`}
          className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:size-7"
        >
          <Info className="size-4" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] gap-3 p-4">
          <RankDetail standing={standing} />
        </PopoverContent>
      </Popover>

      {next && (
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">
          {standing.metCount} of {standing.benchmarks.length} to {RANK_LABELS[next]}
        </span>
      )}
    </div>
  );
}

function RankDetail({ standing }: { standing: RankStanding }) {
  const [showLadder, setShowLadder] = useState(false);
  const here = RANK_BENEFITS[standing.rank];
  const next = standing.next;

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="font-medium">{standing.label} gets you</p>
        <ul className="flex flex-col gap-1.5">
          <Benefit text={here.deals} />
          <Benefit text={here.posting} />
        </ul>
      </div>

      {next && (
        <div className="flex flex-col gap-2 rounded-lg bg-muted/60 p-3">
          <div className="flex items-center gap-2">
            <RankEmblem rank={next} className="size-5 shrink-0" />
            <p className="font-medium">{RANK_LABELS[next]} adds</p>
          </div>
          <ul className="flex flex-col gap-1.5">
            <Benefit text={RANK_BENEFITS[next].deals} locked />
            <Benefit text={RANK_BENEFITS[next].posting} locked />
          </ul>
          <ul className="flex flex-col gap-1 border-t pt-2">
            {standing.benchmarks.map((b) => (
              <li key={b.key} className="flex items-center justify-between gap-3 text-xs">
                <span className={cn(b.met && "text-muted-foreground line-through")}>{b.label}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatMetric(b.key, b.current)} / {formatMetric(b.key, b.target)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Hold any {standing.benchmarks.length === 0 ? "" : "three"} to rank up.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setShowLadder((v) => !v)}
        aria-expanded={showLadder}
        className="flex items-center gap-1.5 self-start text-xs text-muted-foreground hover:text-foreground"
      >
        {showLadder ? "Hide the ladder" : "See every rank"}
        <ChevronDown
          className={cn("size-3 transition-transform", showLadder && "rotate-180")}
          aria-hidden
        />
      </button>

      {showLadder && (
        <ol className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-lg ring-1 ring-foreground/10">
          {RANK_ORDER.map((rank) => {
            const reached = RANK_ORDER.indexOf(rank) <= standing.index;
            const isCurrent = rank === standing.rank;
            return (
              <li
                key={rank}
                className={cn("flex items-start gap-2.5 p-2.5", isCurrent && "bg-accent/60")}
              >
                <RankEmblem rank={rank} locked={!reached} className="mt-0.5 size-6 shrink-0" />
                <div className="flex min-w-0 flex-col">
                  <p className="text-xs font-medium">
                    {RANK_LABELS[rank]}
                    {isCurrent && (
                      <span className="ml-1.5 font-normal text-muted-foreground">you are here</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground text-pretty">
                    {RANK_BENEFITS[rank].deals}
                  </p>
                  <p className="text-xs text-muted-foreground/80">{RANK_BENEFITS[rank].posting}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

function Benefit({ text, locked = false }: { text: string; locked?: boolean }) {
  return (
    <li className={cn("flex items-start gap-2 text-pretty", locked && "text-muted-foreground")}>
      {locked ? (
        <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
      ) : (
        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
      )}
      {text}
    </li>
  );
}
