"use client";

import { useId, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export type LineChartPoint = { label: string; value: number };
// Kept as a closed set of string literals (not functions) -- this component
// is a Client Component, and formatter functions can't cross the Server-to-
// Client boundary as props, only serializable data like this can.
export type LineChartFormat = "views" | "cents" | "posts";

const WIDTH = 640;
const HEIGHT = 220;
const PAD_LEFT = 56;
const PAD_RIGHT = 16;
const PAD_TOP = 28;
const PAD_BOTTOM = 28;

function niceMax(value: number): number {
  if (value <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function formatCentsFull(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function formatCentsShort(cents: number): string {
  const dollars = cents / 100;
  return dollars >= 1000 ? `$${(dollars / 1000).toFixed(1)}K` : `$${dollars.toFixed(0)}`;
}

function formatFull(format: LineChartFormat, value: number): string {
  if (format === "cents") return formatCentsFull(value);
  if (format === "posts") return `${value.toLocaleString("en-US")} post${value === 1 ? "" : "s"}`;
  return `${value.toLocaleString("en-US")} views`;
}

function formatShort(format: LineChartFormat, value: number): string {
  if (format === "cents") return formatCentsShort(value);
  return value >= 1000 ? `${(value / 1000).toFixed(1)}K` : String(value);
}

/**
 * A single-series line/area chart over a labeled x-axis (dates, in practice).
 *
 * `minimal` drops the gridlines, the y-axis and the container: the chart
 * bleeds edge to edge under whatever sentence sits above it, with only the
 * baseline, the end value and the first/last labels left to read against.
 */
export function LineChart({
  points,
  format,
  emptyMessage = "Nothing to show yet.",
  minimal = false,
}: {
  points: LineChartPoint[];
  format: LineChartFormat;
  emptyMessage?: string;
  minimal?: boolean;
}) {
  const gradientId = useId();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const padLeft = minimal ? 8 : PAD_LEFT;
  const padRight = minimal ? 8 : PAD_RIGHT;
  const padBottom = minimal ? 22 : PAD_BOTTOM;
  const plotWidth = WIDTH - padLeft - padRight;
  const plotHeight = HEIGHT - PAD_TOP - padBottom;

  const maxValue = useMemo(() => {
    const max = Math.max(...points.map((p) => p.value), 0);
    return niceMax(max);
  }, [points]);

  const xForIndex = (i: number) =>
    points.length <= 1 ? padLeft : padLeft + (i / (points.length - 1)) * plotWidth;
  const yForValue = (value: number) => PAD_TOP + plotHeight - (value / maxValue) * plotHeight;

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xForIndex(i)} ${yForValue(p.value)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${xForIndex(points.length - 1)} ${PAD_TOP + plotHeight} L ${xForIndex(0)} ${PAD_TOP + plotHeight} Z`
      : "";

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxValue * f));
  const last = points[points.length - 1];
  const hovered = hoverIndex !== null ? points[hoverIndex] : null;
  // Minimal charts mark the one point the sentence above them names -- the
  // peak -- rather than the newest bucket, which is usually today, half over.
  const peakIndex = points.reduce((best, p, i) => (p.value > points[best].value ? i : best), 0);
  const marked = minimal ? peakIndex : points.length - 1;
  const markedPoint = points[marked];
  // The dashed "your average" line, so a spike reads against the norm.
  const average = points.length > 0 ? points.reduce((s, p) => s + p.value, 0) / points.length : 0;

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

  if (points.length === 0 || points.every((p) => p.value === 0)) {
    return (
      <div
        className={cn(
          "viz-root flex h-[220px] items-center justify-center text-sm text-muted-foreground",
          !minimal && "rounded-lg border"
        )}
      >
        {emptyMessage}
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
        aria-label={`Currently ${formatFull(format, last.value)}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-series)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--chart-series)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {!minimal &&
          yTicks.map((tick) => {
            const y = yForValue(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={WIDTH - padRight}
                  y1={y}
                  y2={y}
                  stroke="var(--chart-grid)"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fontSize={11}
                  fill="var(--chart-muted)"
                >
                  {formatShort(format, tick)}
                </text>
              </g>
            );
          })}

        <line
          x1={padLeft}
          x2={WIDTH - padRight}
          y1={PAD_TOP + plotHeight}
          y2={PAD_TOP + plotHeight}
          stroke="var(--chart-baseline)"
          strokeWidth={1}
        />

        {minimal && points.length > 1 && average > 0 && (
          <>
            <line
              x1={padLeft}
              x2={WIDTH - padRight}
              y1={yForValue(average)}
              y2={yForValue(average)}
              stroke="var(--chart-muted)"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <text
              x={WIDTH - padRight}
              y={yForValue(average) - 4}
              textAnchor="end"
              fontSize={10}
              fill="var(--chart-muted)"
            >
              avg {formatShort(format, Math.round(average))}
            </text>
          </>
        )}
        {minimal && points.length > 1 && (
          <>
            <text
              x={padLeft}
              y={HEIGHT - 6}
              textAnchor="start"
              fontSize={11}
              fill="var(--chart-muted)"
            >
              {points[0].label}
            </text>
            <text
              x={WIDTH - padRight}
              y={HEIGHT - 6}
              textAnchor="end"
              fontSize={11}
              fill="var(--chart-muted)"
            >
              {last.label}
            </text>
          </>
        )}

        {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
        <path
          d={linePath}
          fill="none"
          stroke="var(--chart-series)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={minimal ? 1 : undefined}
          className={minimal ? "chart-line-draw-norm" : undefined}
        />

        {markedPoint && (
          <>
            <circle
              cx={xForIndex(marked)}
              cy={yForValue(markedPoint.value)}
              r={4}
              fill="var(--chart-series)"
              stroke="var(--chart-surface)"
              strokeWidth={2}
            />
            <text
              x={xForIndex(marked)}
              y={yForValue(markedPoint.value) - 10}
              textAnchor={marked === 0 ? "start" : marked === points.length - 1 ? "end" : "middle"}
              fontSize={12}
              fontWeight={600}
              fill="var(--chart-text-secondary)"
            >
              {formatFull(format, markedPoint.value)}
            </text>
          </>
        )}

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
              cy={yForValue(hovered.value)}
              r={4}
              fill="var(--chart-series)"
              stroke="var(--chart-surface)"
              strokeWidth={2}
            />
          </>
        )}

        <rect
          x={padLeft}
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
          <span>{hovered.label}</span>
          <span className="font-medium text-foreground">{formatFull(format, hovered.value)}</span>
        </div>
      )}
    </div>
  );
}
