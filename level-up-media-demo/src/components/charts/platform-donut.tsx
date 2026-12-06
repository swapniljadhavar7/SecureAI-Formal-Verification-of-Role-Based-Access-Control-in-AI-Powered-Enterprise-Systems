import { PlatformIcon } from "@/components/icons/platform-icons";
import { PLATFORM_LABELS } from "@/lib/platform";
import { cn } from "@/lib/utils";
import type { Platform } from "@/generated/prisma/client";

export type DonutSlice = { platform: Platform; views: number; posts: number };

const BOX = 180;
const STROKE = 18;
const GAP_DEG = 6;

/**
 * The handoff's five chart steps, brightest first, handed out by share: the
 * leading platform is the brightest segment and the brightest dot in the
 * list, and each one after it a step down. A platform's identity is its
 * name and icon in the list, never its colour, so the steps can follow the
 * ranking -- and the faintest one always lands on the smallest slice.
 */
const SLICE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

function sliceColor(index: number): string {
  return SLICE_COLORS[Math.min(index, SLICE_COLORS.length - 1)];
}

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`;
  return n.toLocaleString();
}

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const [sx, sy] = polar(cx, cy, r, startDeg);
  const [ex, ey] = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`;
}

/** Each slice's start/end angle, with the caps pulled in so they never bleed into a gap. */
function layoutSegments(
  ranked: DonutSlice[],
  total: number,
  available: number,
  capDeg: number
): (DonutSlice & { start: number; end: number })[] {
  const out: (DonutSlice & { start: number; end: number })[] = [];
  let cursor = 0;
  for (const s of ranked) {
    const span = (s.views / total) * available;
    const start = cursor + GAP_DEG / 2;
    const end = start + span;
    cursor = end + GAP_DEG / 2;
    // A sliver shorter than its own caps is drawn as a dot at its midpoint.
    const fits = span > 2 * capDeg;
    out.push({
      ...s,
      start: fits ? start + capDeg : (start + end) / 2,
      end: fits ? end - capDeg : (start + end) / 2 + 0.01,
    });
  }
  return out;
}

/**
 * Platform share as a ring of rounded, gapped segments -- the gaps and the
 * round caps are what make it read as a set of parts rather than a pie. The
 * leading platform's mark sits in the centre; the ranked list beside carries
 * the numbers, so no legend and no colour-only identity.
 */
export function PlatformDonut({
  slices,
  className,
}: {
  slices: DonutSlice[];
  className?: string;
}) {
  const ranked = [...slices].filter((s) => s.views > 0).sort((a, b) => b.views - a.views);
  const total = ranked.reduce((sum, s) => sum + s.views, 0);

  if (ranked.length === 0) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        No approved views on any platform in this window yet.
      </p>
    );
  }

  const cx = BOX / 2;
  const cy = BOX / 2;
  const r = (BOX - STROKE) / 2;
  // Round caps extend past the arc's ends by half the stroke; pull each
  // segment in by that much so caps never bleed into the gap.
  const capDeg = ((STROKE / 2) / r) * (180 / Math.PI);
  const available = 360 - GAP_DEG * ranked.length;

  const segments = layoutSegments(ranked, total, available, capDeg).map((seg) => ({
    ...seg,
    d: arcPath(cx, cy, r, seg.start, seg.end),
  }));

  const leader = ranked[0];

  return (
    <div className={cn("flex flex-wrap items-center gap-6", className)}>
      <div className="relative shrink-0" style={{ width: BOX, height: BOX }}>
        <svg viewBox={`0 0 ${BOX} ${BOX}`} className="absolute inset-0 size-full">
          {segments.map((s, i) => (
            <path
              key={s.platform}
              d={s.d}
              fill="none"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinecap="round"
              style={{ color: sliceColor(i) }}
            >
              <title>
                {`${PLATFORM_LABELS[s.platform]}: ${s.views.toLocaleString()} views (${Math.round((s.views / total) * 100)}%)`}
              </title>
            </path>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <PlatformIcon platform={leader.platform} className="size-9" />
          <span className="text-lg font-semibold tabular-nums">
            {Math.round((leader.views / total) * 100)}%
          </span>
        </div>
      </div>

      <ol className="flex min-w-0 flex-1 basis-64 flex-col divide-y">
        {ranked.map((s, i) => (
          <li key={s.platform} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
            <span
              className="size-2.5 shrink-0 rounded-full bg-current"
              style={{ color: sliceColor(i) }}
              aria-hidden
            />
            <PlatformIcon platform={s.platform} className="size-5" />
            <span className="min-w-0 flex-1 truncate text-sm">{PLATFORM_LABELS[s.platform]}</span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {s.posts} post{s.posts === 1 ? "" : "s"}
            </span>
            <span className="w-14 text-right text-sm font-medium tabular-nums">
              {formatViews(s.views)}
            </span>
            <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
              {Math.round((s.views / total) * 100)}%
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
