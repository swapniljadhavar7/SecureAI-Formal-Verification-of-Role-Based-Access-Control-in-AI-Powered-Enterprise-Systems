"use client";

import { useId, useMemo, useState } from "react";

export type EarningsPoint = {
  date: string; // ISO date
  cumulativeCents: number;
};

const WIDTH = 640;
const HEIGHT = 220;
const PAD_LEFT = 56;
const PAD_RIGHT = 16;
// Headroom for the end-value label, which sits above the last point --
// without it, a point at the very top of the range (e.g. the current max)
// clips its own label against the SVG's top edge.
const PAD_TOP = 28;
const PAD_BOTTOM = 28;

function formatCentsShort(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 1000) {
    return `$${(dollars / 1000).toFixed(1)}K`;
  }
  return `$${dollars.toFixed(0)}`;
}

function formatCentsFull(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

function niceMax(value: number): number {
  if (value <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

export function EarningsChart({ points }: { points: EarningsPoint[] }) {
  const gradientId = useId();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const maxCents = useMemo(() => {
    const max = Math.max(...points.map((p) => p.cumulativeCents), 0);
    return niceMax(max);
  }, [points]);

  const xForIndex = (i: number) =>
    points.length <= 1 ? PAD_LEFT : PAD_LEFT + (i / (points.length - 1)) * plotWidth;
  const yForCents = (cents: number) => PAD_TOP + plotHeight - (cents / maxCents) * plotHeight;

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xForIndex(i)} ${yForCents(p.cumulativeCents)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${xForIndex(points.length - 1)} ${PAD_TOP + plotHeight} L ${xForIndex(0)} ${PAD_TOP + plotHeight} Z`
      : "";

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxCents * f));
  const last = points[points.length - 1];
  const hovered = hoverIndex !== null ? points[hoverIndex] : null;

  function handlePointerMove(e: React.PointerEvent<SVGRectElement>) {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const scale = WIDTH / rect.width;
    const svgX = x * scale;
    let nearest = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const dist = Math.abs(xForIndex(i) - svgX);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = i;
      }
    }
    setHoverIndex(nearest);
  }

  if (points.length === 0) {
    return (
      <div className="viz-root flex h-[220px] items-center justify-center rounded-lg border text-sm text-muted-foreground">
        Your earnings will show up here once a submission is approved.
      </div>
    );
  }

  return (
    <div className="viz-root">
      {/* One set for every viewer, in the handoff's roles: a steel line, a
          hairline grid, the divider for the baseline, secondary and
          tertiary text, and the ground as the halo that cuts each dot out.
          It used to be a light set with a `.dark` twin, so a light-OS
          viewer got dark-grey labels at 1.8:1 on navy. */}
      <style>{`
        .viz-root {
          color-scheme: dark;
          --chart-surface: var(--background);
          --chart-text-secondary: var(--muted-foreground);
          --chart-muted: #8e959d;
          --chart-grid: #2f3e4d;
          --chart-baseline: var(--border);
          --chart-series: var(--chart-1);
        }
      `}</style>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label={`Earnings over time, currently ${formatCentsFull(last.cumulativeCents)}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-series)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--chart-series)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = yForCents(tick);
          return (
            <g key={tick}>
              <line
                x1={PAD_LEFT}
                x2={WIDTH - PAD_RIGHT}
                y1={y}
                y2={y}
                stroke="var(--chart-grid)"
                strokeWidth={1}
              />
              <text
                x={PAD_LEFT - 8}
                y={y}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={11}
                fill="var(--chart-muted)"
              >
                {formatCentsShort(tick)}
              </text>
            </g>
          );
        })}

        <line
          x1={PAD_LEFT}
          x2={WIDTH - PAD_RIGHT}
          y1={PAD_TOP + plotHeight}
          y2={PAD_TOP + plotHeight}
          stroke="var(--chart-baseline)"
          strokeWidth={1}
        />

        {areaPath && (
          <path
            d={areaPath}
            fill={`url(#${gradientId})`}
            className="animate-in fade-in duration-700 delay-200 fill-mode-both"
          />
        )}
        <path
          d={linePath}
          fill="none"
          stroke="var(--chart-series)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="chart-line-draw"
        />

        <circle
          cx={xForIndex(points.length - 1)}
          cy={yForCents(last.cumulativeCents)}
          r={4}
          fill="var(--chart-series)"
          stroke="var(--chart-surface)"
          strokeWidth={2}
          className="origin-center animate-in zoom-in-50 fade-in duration-300 delay-700 fill-mode-both"
        />
        <text
          x={xForIndex(points.length - 1)}
          y={yForCents(last.cumulativeCents) - 10}
          textAnchor="end"
          fontSize={12}
          fontWeight={600}
          fill="var(--chart-text-secondary)"
          className="animate-in fade-in duration-300 delay-700 fill-mode-both"
        >
          {formatCentsFull(last.cumulativeCents)}
        </text>

        {hovered && (
          <>
            <line
              x1={xForIndex(hoverIndex!)}
              x2={xForIndex(hoverIndex!)}
              y1={PAD_TOP}
              y2={PAD_TOP + plotHeight}
              stroke="var(--chart-baseline)"
              strokeWidth={1}
            />
            <circle
              cx={xForIndex(hoverIndex!)}
              cy={yForCents(hovered.cumulativeCents)}
              r={4}
              fill="var(--chart-series)"
              stroke="var(--chart-surface)"
              strokeWidth={2}
            />
          </>
        )}

        <rect
          x={PAD_LEFT}
          y={PAD_TOP}
          width={plotWidth}
          height={plotHeight}
          fill="transparent"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIndex(null)}
        />
      </svg>
      {hovered && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{new Date(hovered.date).toLocaleDateString("en-US")}</span>
          <span className="font-medium text-foreground">
            {formatCentsFull(hovered.cumulativeCents)}
          </span>
        </div>
      )}
    </div>
  );
}
