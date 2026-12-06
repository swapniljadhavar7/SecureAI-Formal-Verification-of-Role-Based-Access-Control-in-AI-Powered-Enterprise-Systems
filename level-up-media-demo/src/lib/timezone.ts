/**
 * One timezone for every "which day / which hour" bucket the product draws
 * -- heatmaps, streak weeks, "mostly Tuesdays". The server runs in UTC, and
 * a 9pm post in New York is tomorrow in UTC; bucketing there would put a
 * Tuesday-night post on Wednesday. Set APP_TIMEZONE to wherever the team
 * and most creators are.
 */
export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "America/New_York";

let formatter: Intl.DateTimeFormat | null = null;
function getFormatter(): Intl.DateTimeFormat {
  formatter ??= new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIMEZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  });
  return formatter;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** Monday = 0 ... Sunday = 6. */
  weekday: number;
  /** YYYY-MM-DD in the app timezone. */
  dateKey: string;
};

export function zonedParts(d: Date): ZonedParts {
  const parts: Record<string, string> = {};
  for (const p of getFormatter().formatToParts(d)) {
    if (p.type !== "literal") parts[p.type] = p.value;
  }
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  return {
    year,
    month,
    day,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: WEEKDAY_INDEX[parts.weekday] ?? 0,
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

/**
 * A Date whose *local* fields equal the app-timezone fields of `d`, so
 * timezone-naive arithmetic (start of week, day counts) runs in the app
 * timezone regardless of where the server is. Only for bucketing -- never
 * store or compare it against real instants.
 */
export function toZonedLocal(d: Date): Date {
  const z = zonedParts(d);
  return new Date(z.year, z.month - 1, z.day, z.hour, z.minute, z.second);
}

/** The instant that is 00:00 on the given calendar day in the app timezone. */
export function zonedMidnightUtc(year: number, month1: number, day: number): Date {
  let guess = Date.UTC(year, month1 - 1, day);
  // Two passes cover the rare DST boundary at midnight.
  for (let i = 0; i < 2; i++) {
    const z = zonedParts(new Date(guess));
    const asUtc = Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, z.second);
    guess -= asUtc - Date.UTC(year, month1 - 1, day);
  }
  return new Date(guess);
}

/**
 * A moment as a date in the app timezone, for the page. The server runs in
 * UTC, so a bare toLocaleDateString() put anything after about 7pm in New
 * York on the next day. Only for real instants (paid at, submitted at) --
 * a day picked in a date input is stored as midnight UTC and must stay UTC.
 */
export function formatAppDate(d: Date, options: Intl.DateTimeFormatOptions = {}): string {
  return d.toLocaleDateString("en-US", { ...options, timeZone: APP_TIMEZONE });
}

/** As formatAppDate, with the time of day. */
export function formatAppDateTime(d: Date, options: Intl.DateTimeFormatOptions = {}): string {
  return d.toLocaleString("en-US", { ...options, timeZone: APP_TIMEZONE });
}

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** Short zone label for chart footers, e.g. "EDT". */
export function timezoneAbbreviation(d: Date = new Date()): string {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIMEZONE,
    timeZoneName: "short",
  })
    .formatToParts(d)
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? APP_TIMEZONE;
}
