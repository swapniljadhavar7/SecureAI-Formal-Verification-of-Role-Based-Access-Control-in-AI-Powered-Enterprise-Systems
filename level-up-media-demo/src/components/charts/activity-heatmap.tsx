import { cn } from "@/lib/utils";
import { WEEKDAY_LABELS, WEEKDAY_NAMES } from "@/lib/timezone";

export type HeatmapGrid = {
  /** [weekday 0-6][hour 0-23] */
  cells: number[][];
  max: number;
  total: number;
  /** Timezone label the hours are in, e.g. "EDT". */
  zone: string;
  /** Business hours to hatch behind the grid, as [startHour, endHour). */
  band?: [number, number];
};

const HOUR_TICKS = [0, 6, 12, 18];

function hourLabel(h: number): string {
  if (h === 0) return "12am";
  if (h === 12) return "12pm";
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

/**
 * When things happen, by hour and weekday. One hue -- intensity is the value
 * -- with every empty cell still drawn, so a quiet Sunday reads as quiet
 * rather than missing. The hatched band is the second layer: the hours
 * someone is at their desk, so the admin can see at a glance what lands
 * outside them.
 */
export function ActivityHeatmap({
  grid,
  unit,
  className,
}: {
  grid: HeatmapGrid;
  /** Noun for the tooltip: "posts", "submissions". */
  unit: string;
  className?: string;
}) {
  const [bandStart, bandEnd] = grid.band ?? [-1, -1];

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[540px] gap-y-1"
          style={{ gridTemplateColumns: "2.25rem repeat(24, minmax(0, 1fr))" }}
        >
          {/* The second layer: a hatched strip over the hours someone is at a desk. */}
          {grid.band && (
            <>
              <span aria-hidden />
              {Array.from({ length: 24 }, (_, hour) => (
                <span
                  key={hour}
                  className={cn(
                    "mx-px h-1.5 rounded-sm",
                    hour >= bandStart && hour < bandEnd && "heat-band"
                  )}
                  aria-hidden
                />
              ))}
            </>
          )}
          {grid.cells.map((row, day) => (
            <div key={day} className="contents">
              <span className="pr-2 text-right text-[11px] leading-4 text-muted-foreground">
                {WEEKDAY_LABELS[day]}
              </span>
              {row.map((value, hour) => {
                const heat = grid.max > 0 ? value / grid.max : 0;
                return (
                  <span
                    key={hour}
                    className="heat-cell mx-px h-4 rounded-[3px]"
                    style={{ ["--heat" as string]: heat === 0 ? 0 : 0.15 + heat * 0.85 }}
                    title={`${WEEKDAY_NAMES[day]} ${hourLabel(hour)}: ${value} ${unit}`}
                  />
                );
              })}
            </div>
          ))}
          <span aria-hidden />
          {Array.from({ length: 24 }, (_, hour) => (
            <span
              key={hour}
              className="text-[10px] leading-4 text-muted-foreground tabular-nums"
            >
              {HOUR_TICKS.includes(hour) ? hourLabel(hour) : ""}
            </span>
          ))}
        </div>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>
          {grid.total.toLocaleString()} {unit} · hours in {grid.zone}
          {grid.band ? ` · hatched: ${hourLabel(grid.band[0])}–${hourLabel(grid.band[1])}` : ""}
        </span>
        <span className="inline-flex items-center gap-1.5" aria-label={`Scale from 0 to ${grid.max}`}>
          <span className="tabular-nums">0</span>
          <span className="inline-flex gap-px">
            {[0, 0.25, 0.5, 0.75, 1].map((h) => (
              <span
                key={h}
                className="heat-cell size-3 rounded-[2px]"
                style={{ ["--heat" as string]: h === 0 ? 0 : 0.15 + h * 0.85 }}
              />
            ))}
          </span>
          <span className="tabular-nums">{grid.max}</span>
        </span>
      </p>
    </div>
  );
}
