import { zonedMidnightUtc } from "@/lib/timezone";

export type DateRangeKey = "week" | "month" | "all" | "custom";

type DayRef = { year: number; month: number; day: number };

/**
 * A "YYYY-MM-DD" from the address, or null if it isn't a real calendar day.
 * The analytics pages take ?from= and ?to= straight from the URL, and an
 * unchecked "not-a-date" used to reach the database as Invalid Date and
 * take the page down.
 */
export function parseDayKey(raw: string | undefined | null): DayRef | null {
  const match = raw?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  const real =
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day;
  return real ? { year, month, day } : null;
}

/**
 * Resolves ?range / &from / &to into a window [start, end) of real instants.
 * Days are days in the app timezone, so "to Dec 3" runs to midnight at the
 * end of Dec 3 there -- not in the server's own timezone, which is UTC. A
 * date that doesn't parse is ignored, as if it weren't there.
 */
export function resolveDateRange(
  range: string | undefined,
  from: string | undefined,
  to: string | undefined,
  now: Date = new Date(),
): { start: Date; end: Date; key: DateRangeKey } {
  const toDay = parseDayKey(to);
  const fromDay = parseDayKey(from);
  const end = toDay ? zonedMidnightUtc(toDay.year, toDay.month, toDay.day + 1) : now;

  if (range === "custom" && (fromDay || toDay)) {
    const start = fromDay
      ? zonedMidnightUtc(fromDay.year, fromDay.month, fromDay.day)
      : new Date(0);
    return { start, end, key: "custom" };
  }
  // Six and twenty-nine days back, as before: the window ends at `end`, so
  // with today included that's a week and a month.
  if (range === "week") {
    return { start: new Date(end.getTime() - 6 * DAY_MS), end, key: "week" };
  }
  if (range === "all") {
    return { start: new Date(0), end, key: "all" };
  }
  return { start: new Date(end.getTime() - 29 * DAY_MS), end, key: "month" };
}

const DAY_MS = 24 * 60 * 60 * 1000;
