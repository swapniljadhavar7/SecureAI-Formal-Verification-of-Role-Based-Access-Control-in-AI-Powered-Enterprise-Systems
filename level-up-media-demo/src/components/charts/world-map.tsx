import world from "@/lib/world-map.json";
import { formatViewsCompact } from "@/lib/insights";
import type { CountryViews } from "@/lib/analytics";
import { cn } from "@/lib/utils";

type WorldMap = {
  width: number;
  height: number;
  sphere: string;
  countries: { code: string; name: string; d: string }[];
};

const MAP = world as WorldMap;

/**
 * Where the creators are: a world map with each country filled by its
 * share of views, and the ranked list beside it. One hue, intensity is the
 * value, every country still drawn -- an empty map should look like a map,
 * not a bug. The list carries the numbers so the fill never has to be read
 * precisely.
 */
export function WorldMap({
  countries,
  unknownViews,
  unknownCreators,
  className,
}: {
  countries: CountryViews[];
  unknownViews: number;
  unknownCreators: number;
  className?: string;
}) {
  const total = countries.reduce((s, c) => s + c.views, 0) + unknownViews;
  const max = Math.max(1, ...countries.map((c) => c.views));
  const byCode = new Map(countries.map((c) => [c.code, c]));
  const ranked = countries.slice(0, 6);

  return (
    <div className={cn("grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]", className)}>
      <div className="min-w-0">
        <svg
          viewBox={`0 0 ${MAP.width} ${MAP.height}`}
          className="w-full"
          role="img"
          aria-label={
            countries.length === 0
              ? "World map with no located creators yet"
              : `Views by creator country, led by ${countries[0].name}`
          }
        >
          <path d={MAP.sphere} fill="none" stroke="currentColor" className="text-border" strokeWidth={1} />
          {MAP.countries.map((c) => {
            const hit = byCode.get(c.code);
            const heat = hit ? 0.25 + (hit.views / max) * 0.75 : 0;
            return (
              <path
                key={c.code}
                d={c.d}
                stroke="var(--background)"
                strokeWidth={0.6}
                style={{
                  fill: hit
                    ? `color-mix(in oklab, var(--primary) ${Math.round(heat * 100)}%, var(--muted))`
                    : "var(--border)",
                }}
              >
                <title>
                  {hit
                    ? `${c.name}: ${hit.views.toLocaleString()} views from ${hit.creators} creator${hit.creators === 1 ? "" : "s"}`
                    : c.name}
                </title>
              </path>
            );
          })}
        </svg>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        {ranked.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No creator on this campaign has a location on file yet. It&rsquo;s the &ldquo;Location&rdquo;
            field on their profile.
          </p>
        ) : (
          <ol className="flex flex-col divide-y">
            {ranked.map((c) => (
              <li key={c.code} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
                <div className="flex items-center gap-2 text-sm">
                  {/* A code chip rather than a flag emoji: Windows renders flags as bare letters anyway. */}
                  <span className="w-7 shrink-0 rounded border bg-muted px-1 text-center font-mono text-[10px] text-muted-foreground">
                    {c.code}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {c.creators} creator{c.creators === 1 ? "" : "s"}
                  </span>
                  <span className="w-14 text-right font-medium tabular-nums">
                    {formatViewsCompact(c.views)}
                  </span>
                  <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                    {total > 0 ? Math.round((c.views / total) * 100) : 0}%
                  </span>
                </div>
                <span className="h-1 w-full overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary/70"
                    style={{ width: `${Math.max(2, (c.views / max) * 100)}%` }}
                  />
                </span>
              </li>
            ))}
          </ol>
        )}
        {unknownCreators > 0 && (
          <p className="text-xs text-muted-foreground tabular-nums">
            {unknownCreators} creator{unknownCreators === 1 ? "" : "s"} without a location:{" "}
            {formatViewsCompact(unknownViews)} views not placed.
          </p>
        )}
      </div>
    </div>
  );
}
