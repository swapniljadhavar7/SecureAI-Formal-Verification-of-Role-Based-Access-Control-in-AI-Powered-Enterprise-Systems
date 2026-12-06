import { cn } from "@/lib/utils";

export type PostingGridData = {
  /** Columns of seven days, oldest week first. Each cell: date key, count, and whether it's in the future. */
  weeks: { dateKey: string; count: number; future: boolean }[][];
  /** Month label to draw above a given week index. */
  monthLabels: { week: number; label: string }[];
  max: number;
  total: number;
};

/**
 * A year of posting as a grid of days, one hue, the way contribution graphs
 * work. Rhythm is the point: a creator sees their own gaps and runs without
 * reading a single number, and a run of dark cells is the streak made
 * visible.
 */
export function PostingGrid({ data, className }: { data: PostingGridData; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="overflow-x-auto">
        <div className="flex min-w-[720px] flex-col gap-1">
          <div className="relative h-4">
            {data.monthLabels.map((m) => (
              <span
                key={`${m.week}-${m.label}`}
                className="absolute text-[10px] text-muted-foreground"
                style={{ left: `calc(${m.week} * (100% / ${data.weeks.length}))` }}
              >
                {m.label}
              </span>
            ))}
          </div>
          <div
            className="grid gap-[3px]"
            style={{
              gridTemplateColumns: `repeat(${data.weeks.length}, minmax(0, 1fr))`,
              gridAutoFlow: "column",
              gridTemplateRows: "repeat(7, minmax(0, 1fr))",
            }}
          >
            {data.weeks.map((week) =>
              week.map((day) => {
                const heat = data.max > 0 ? day.count / data.max : 0;
                return (
                  <span
                    key={day.dateKey}
                    title={day.future ? undefined : `${day.dateKey}: ${day.count} video${day.count === 1 ? "" : "s"}`}
                    className={cn(
                      "heat-cell aspect-square rounded-[2px]",
                      day.future && "opacity-0"
                    )}
                    style={{ ["--heat" as string]: heat === 0 ? 0 : 0.25 + heat * 0.75 }}
                  />
                );
              })
            )}
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {data.total.toLocaleString()} video{data.total === 1 ? "" : "s"} in the last year
      </p>
    </div>
  );
}
