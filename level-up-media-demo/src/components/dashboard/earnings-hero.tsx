"use client";

import { useState } from "react";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CreatorEarnings } from "@/lib/creator-earnings";

/**
 * The money, first and biggest, because it's the reason anyone is here.
 *
 * Three views behind one toggle: everything ever, this month, and how much
 * of it has settled versus how much is still inside the view window.
 */

type View = "lifetime" | "month" | "split";

export function EarningsHero({
  earnings,
  className,
}: {
  earnings: CreatorEarnings;
  className?: string;
}) {
  const [view, setView] = useState<View>("lifetime");
  const tabs: { key: View; label: string }[] = [
    { key: "lifetime", label: "All time" },
    { key: "month", label: earnings.monthLabel },
    { key: "split", label: "Settled vs counting" },
  ];

  return (
    <section className={cn("flex flex-col gap-5", className)}>
      <div
        role="tablist"
        aria-label="Which earnings to show"
        className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full bg-muted p-1"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={view === t.key}
            onClick={() => setView(t.key)}
            className={cn(
              "flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors md:min-h-0 md:py-2",
              view === t.key
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {view === "split" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Figure
            value={earnings.settledCents}
            label="Settled"
            sub="Past the view window, final"
            tone="good"
          />
          <Figure
            value={earnings.settlingCents}
            label="Still counting"
            sub={
              earnings.settlingClips > 0
                ? `${earnings.settlingClips} clip${earnings.settlingClips === 1 ? "" : "s"} inside the view window`
                : "Nothing settling"
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-h1 tabular-nums">
            {formatCents(view === "lifetime" ? earnings.lifetimeCents : earnings.monthCents)}
          </p>
          <p className="text-muted-foreground">
            {view === "lifetime" ? "Earned since you joined" : `Earned in ${earnings.monthLabel}`}
          </p>
        </div>
      )}
    </section>
  );
}

function Figure({
  value,
  label,
  sub,
  tone,
}: {
  value: number;
  label: string;
  sub: string;
  tone?: "good";
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className={cn("text-h2 tabular-nums", tone === "good" && value > 0 && "text-success")}>
        {formatCents(value)}
      </p>
      <p className="font-medium">{label}</p>
      <p className="text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}
