import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CreatorTrialSummary, TrialFilter } from "@/lib/trial-server";

/**
 * "On trial" on a creator's row or profile.
 *
 * Trial status belongs to a campaign, not a person, so the tag names the
 * campaign rather than implying the creator is on trial in general. Someone
 * mid-trial for two brands gets both; someone who has only ever passed gets
 * nothing, because "passed a trial once" is not a state anyone needs
 * flagged at a glance.
 */
export function CreatorTrialTag({
  summary,
  className,
}: {
  summary: CreatorTrialSummary | undefined;
  className?: string;
}) {
  const active = summary?.active ?? [];
  if (active.length === 0) return null;

  const awaiting = active.filter((row) => row.state === "PENDING_REVIEW");
  // Awaiting a decision is the one that needs someone to act, so it wins
  // the colour when a creator is in both states at once.
  const variant = awaiting.length > 0 ? "default" : "secondary";
  const label =
    awaiting.length > 0
      ? `Awaiting decision — ${awaiting.map((r) => r.brandName).join(", ")}`
      : `On trial — ${active.map((r) => r.brandName).join(", ")}`;

  return (
    <Badge variant={variant} className={cn("whitespace-nowrap", className)}>
      {label}
    </Badge>
  );
}

const FILTERS: { key: TrialFilter; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "on-trial", label: "On trial" },
  { key: "passed", label: "Passed" },
];

/**
 * Toggles the creator table between everyone, the ones mid-trial, and the
 * ones through it. Plain links so the choice is in the URL and survives a
 * reload and a share.
 */
export function TrialFilterTabs({
  active,
  basePath,
  params,
}: {
  active: TrialFilter;
  basePath: string;
  /** Other query params to keep, such as the current sort. */
  params?: Record<string, string | undefined>;
}) {
  function href(filter: TrialFilter): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value) search.set(key, value);
    }
    if (filter === "all") search.delete("trial");
    else search.set("trial", filter);
    const query = search.toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  return (
    <nav className="flex flex-wrap gap-1" aria-label="Filter by trial status">
      {FILTERS.map((filter) => {
        const isActive = filter.key === active;
        return (
          <Link
            key={filter.key}
            href={href(filter.key)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
              isActive
                ? "border-primary bg-primary/10 text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {filter.label}
          </Link>
        );
      })}
    </nav>
  );
}
