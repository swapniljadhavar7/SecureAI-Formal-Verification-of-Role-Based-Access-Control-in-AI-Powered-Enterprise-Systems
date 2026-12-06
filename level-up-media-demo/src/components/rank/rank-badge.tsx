import { cn } from "@/lib/utils";
import { RANK_LABELS } from "@/lib/rank";
import type { CreatorRank } from "@/generated/prisma/client";

/** One class per rank; the colours live in globals.css next to the tier sheen. */
export const RANK_CLASS: Record<CreatorRank, string> = {
  ROOKIE: "rank-rookie",
  BRONZE: "rank-bronze",
  SILVER: "rank-silver",
  GOLD: "rank-gold",
  PLATINUM: "rank-platinum",
  DIAMOND: "rank-diamond",
  MYTHIC: "rank-mythic",
};

/**
 * The rank emblem: a faceted gem whose colour is the rank. Drawn once here
 * so the badge, the hero card, the ladder and the celebration all show the
 * same shape at different sizes.
 */
export function RankEmblem({
  rank,
  className,
  locked = false,
}: {
  rank: CreatorRank;
  className?: string;
  locked?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("rank-emblem size-6 shrink-0", RANK_CLASS[rank], locked && "rank-locked", className)}
      aria-hidden
    >
      <path d="M20 3 35 14 29 36H11L5 14Z" fill="var(--rank-fill)" stroke="var(--rank-ink)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M20 3 11 36M20 3l9 33M5 14h30M11 36 20 22l9 14" fill="none" stroke="var(--rank-ink)" strokeWidth="1" strokeOpacity="0.45" strokeLinejoin="round" />
      <path d="M20 3 35 14H5Z" fill="var(--rank-ink)" fillOpacity="0.18" />
    </svg>
  );
}

/** The rank as a pill, for every card and row that shows a creator. */
export function RankBadge({
  rank,
  className,
  size = "sm",
}: {
  rank: CreatorRank;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "rank-pill inline-flex w-fit items-center gap-1.5 rounded-full border font-medium whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
        RANK_CLASS[rank],
        className
      )}
    >
      <RankEmblem rank={rank} className={size === "sm" ? "size-3.5" : "size-4"} />
      {RANK_LABELS[rank]}
    </span>
  );
}
