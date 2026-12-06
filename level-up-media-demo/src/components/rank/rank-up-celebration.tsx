"use client";

import { useEffect, useState, useTransition } from "react";
import { dismissRankUp } from "@/actions/ranks";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { RankEmblem, RANK_CLASS } from "@/components/rank/rank-badge";
import { cn } from "@/lib/utils";
import { RANK_LABELS } from "@/lib/rank";
import type { CreatorRank } from "@/generated/prisma/client";

/**
 * The rank-up moment. Shown once per rank, the first time the dashboard
 * loads after the climb, and dismissed by the creator -- never on a timer,
 * so a screenshot is always possible. Flecks fall for a few seconds and
 * stop; the emblem stays.
 */
export function RankUpCelebration({
  rank,
  displayName,
}: {
  rank: CreatorRank;
  displayName: string;
}) {
  const [open, setOpen] = useState(true);
  const [pending, startTransition] = useTransition();
  // The moment is dismissed by the creator, never a timer, so it can always be screenshotted.

  function close() {
    setOpen(false);
    startTransition(async () => {
      await dismissRankUp(rank);
    });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      startTransition(async () => {
        await dismissRankUp(rank);
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, rank, startTransition]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rank-up-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-6 backdrop-blur-sm"
    >
      <div className="celebrate-card relative flex w-full max-w-sm flex-col items-center gap-6 overflow-hidden rounded-2xl border bg-card p-8 text-center shadow-modal">
        {/* The spotlight: a soft radial glow behind the emblem, in the rank's own colour. */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-56",
            RANK_CLASS[rank],
          )}
          style={{
            background:
              "radial-gradient(60% 70% at 50% 30%, color-mix(in oklab, var(--rank-ink) 28%, transparent), transparent 70%)",
          }}
        />
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <X className="size-4" />
        </button>
        <span
          className={cn(
            "relative flex size-32 items-center justify-center",
            RANK_CLASS[rank],
          )}
        >
          <span
            aria-hidden
            className="pulse-ring inset-0"
            style={{ ["--pulse-color" as string]: "var(--rank-ink)" }}
          />
          <RankEmblem rank={rank} className="rank-land relative size-32" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-overline text-muted-foreground">Rank up</p>
          <h2 id="rank-up-title" className="text-h3">
            You reached {RANK_LABELS[rank]}
          </h2>
          <p className="text-sm text-muted-foreground">
            {displayName}, you now compete with {RANK_LABELS[rank]} creators.
          </p>
        </div>
        <Button onClick={close} disabled={pending} className="w-full">
          Continue
        </Button>
      </div>
    </div>
  );
}
