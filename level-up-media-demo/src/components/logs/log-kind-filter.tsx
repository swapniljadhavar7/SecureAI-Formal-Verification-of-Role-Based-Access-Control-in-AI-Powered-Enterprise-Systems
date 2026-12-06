"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { KIND_LABELS, ALL_KINDS as KINDS } from "@/lib/activity-kinds";
import type { ActivityKind } from "@/generated/prisma/client";

/**
 * Toggle chips rather than a dropdown: an admin scanning the log flips
 * between "just errors" and "just payouts" constantly, and a chip is one
 * click each way. Multi-select, since "errors and payouts" is a real
 * question too. State lives in the URL so a filtered view can be shared.
 */
export function LogKindFilter({ counts }: { counts: Partial<Record<ActivityKind, number>> }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = new Set(
    (searchParams.get("kind") ?? "").split(",").filter(Boolean) as ActivityKind[]
  );

  function toggle(kind: ActivityKind) {
    const next = new Set(active);
    if (next.has(kind)) next.delete(kind);
    else next.add(kind);

    const params = new URLSearchParams(searchParams.toString());
    if (next.size === 0) params.delete("kind");
    else params.set("kind", [...next].join(","));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function clear() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("kind");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={clear}
        className={cn(
          "rounded-full border px-3 py-1 text-sm transition-colors",
          active.size === 0
            ? "border-foreground bg-foreground text-background"
            : "text-muted-foreground hover:bg-muted"
        )}
      >
        Everything
      </button>
      {KINDS.map((kind) => {
        const on = active.has(kind);
        const isError = kind === "ERROR";
        return (
          <button
            key={kind}
            type="button"
            onClick={() => toggle(kind)}
            aria-pressed={on}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors",
              on
                ? isError
                  ? "border-destructive bg-destructive text-white"
                  : "border-foreground bg-foreground text-background"
                : isError
                  ? "border-destructive/40 text-destructive hover:bg-destructive/10"
                  : "text-muted-foreground hover:bg-muted"
            )}
          >
            {KIND_LABELS[kind]}
            {counts[kind] !== undefined && counts[kind] > 0 && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs tabular-nums",
                  on ? "bg-background/20" : "bg-muted"
                )}
              >
                {counts[kind]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
