"use client";

import { useEffect, useRef, useState } from "react";
import { formatViewsCompact } from "@/lib/insights";
import { formatCents } from "@/lib/money";

const DURATION_MS = 500;

/**
 * Named formats rather than a function prop, so a server component can
 * render a counter (functions can't cross into a client component).
 */
export type CountFormat = "number" | "views" | "cents" | "dollars";

const FORMATS: Record<CountFormat, (n: number) => string> = {
  number: (n) => Math.round(n).toLocaleString("en-US"),
  views: (n) => formatViewsCompact(Math.round(n)),
  cents: (n) => formatCents(Math.round(n)),
  dollars: (n) => formatCents(Math.round(n)).replace(/\.00$/, ""),
};

/** One easing for every counter: fast out of the gate, settling on the final digit. */
function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

/**
 * A number that climbs to its value instead of snapping there: from zero
 * on first paint, and from the old value whenever a fresh one arrives (a
 * live refresh after an approval, a poll landing). Formatting is the
 * caller's, so the same component handles views, dollars and scores. The
 * server renders the final value, so nothing shifts on hydration and a
 * reader without JavaScript sees the real figure; with reduced motion
 * preferred, the value simply changes.
 */
export function CountUp({
  value,
  format = "number",
  className,
}: {
  value: number;
  format?: CountFormat;
  className?: string;
}) {
  const fmt = FORMATS[format];
  const [shown, setShown] = useState(value);
  // Where the last run ended; null until the first run, which climbs from zero.
  const settled = useRef<number | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = settled.current ?? 0;
    const t0 = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = reduced || start === value ? 1 : Math.min(1, (now - t0) / DURATION_MS);
      setShown(start + (value - start) * easeOutQuart(t));
      if (t < 1) frame = requestAnimationFrame(tick);
      else settled.current = value;
    });
    return () => {
      cancelAnimationFrame(frame);
      settled.current = value;
    };
  }, [value]);

  return (
    <span className={className} aria-label={fmt(value)}>
      {fmt(shown)}
    </span>
  );
}
