const pad2 = (n: number) => String(n).padStart(2, "0");

/** `YYYY-MM-DD` for a local calendar day (`month` 1-12). */
export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** `YYYY-MM-DD` of the local calendar day on which a stored UTC instant falls. */
export function localDateKey(iso: string): string {
  const date = new Date(iso);
  return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** UTC ISO bounds `[start, end)` of a local time range, comparable with stored instants. */
export interface UtcRange {
  start: string;
  end: string;
}

/**
 * Sorts after every stored instant (`toISOString()` of a year up to 9999,
 * "9999-12-31T23:59:59.999Z" at most): `~` comes after every digit.
 */
const AFTER_LAST_INSTANT = "9999-12-31T23:59:59.999Z~";

/**
 * `date` as a range bound comparable with stored instants. Past year 9999
 * `toISOString()` gives "+010000-…", which sorts *before* every "9999-…"
 * string, so such a bound becomes {@link AFTER_LAST_INSTANT}.
 */
function boundOf(date: Date): string {
  const iso = date.toISOString();
  return iso.startsWith("+") ? AFTER_LAST_INSTANT : iso;
}

/**
 * Local midnight of `year`-`month`-`day` (`month` 1-12, overflow rolls over).
 * `setFullYear` keeps years 0-99 as given, unlike `new Date(y, m, d)`.
 */
function localMidnight(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * UTC bounds of a local calendar day: local midnight to the next local
 * midnight (23 or 25 hours on clock-change days). Null when the day does not
 * exist (e.g. 2026-02-31).
 */
export function localDayRange(year: number, month: number, day: number): UtcRange | null {
  const start = localMidnight(year, month, day);
  if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== day) {
    return null;
  }
  return { start: boundOf(start), end: boundOf(localMidnight(year, month, day + 1)) };
}

/** UTC bounds of local calendar month `month` (1-12) of `year`. */
export function localMonthRange(year: number, month: number): UtcRange {
  return {
    start: boundOf(localMidnight(year, month, 1)),
    end: boundOf(localMidnight(year, month + 1, 1)),
  };
}

/** Local midnight of the local calendar day on which `date` falls. */
export function startOfLocalDay(date: Date): Date {
  return localMidnight(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/**
 * UTC bounds of the local calendar days `from` to `to`, both included: local
 * midnight of `from`'s day to the local midnight after `to`'s day.
 */
export function localDaysRange(from: Date, to: Date): UtcRange {
  return {
    start: boundOf(startOfLocalDay(from)),
    end: boundOf(localMidnight(to.getFullYear(), to.getMonth() + 1, to.getDate() + 1)),
  };
}

/**
 * `date` moved by `n` calendar months in local time, keeping its time of day;
 * the day of month is clamped to the target month's length (31 Aug - 6 months
 * → 28 Feb, or 29 in a leap year).
 */
export function addMonths(date: Date, n: number): Date {
  const result = new Date(date.getTime());
  result.setDate(1);
  result.setMonth(result.getMonth() + n);
  // Day 0 of the next month is the target month's last day.
  const lastDay = localMidnight(result.getFullYear(), result.getMonth() + 2, 0).getDate();
  result.setDate(Math.min(date.getDate(), lastDay));
  return result;
}

/**
 * Half of `months` calendar months after `date`: the midpoint of `date` and
 * `addMonths(date, months)`, since an odd count has no whole half
 * (15 Jun + half of 1 month → 30 Jun).
 */
export function lookaheadEnd(date: Date, months: number): Date {
  return new Date((date.getTime() + addMonths(date, months).getTime()) / 2);
}

/** Localized long date (e.g. "Tue 27 Oct 2026"), or "" for an invalid date. */
export function formatFullDate(date: Date): string {
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * The instant at the local calendar day of `day` and the local hour and minute
 * of `time`, to the minute: what a date picker followed by a time picker chose.
 */
export function atLocalDateTime(day: Date, time: Date): Date {
  const result = new Date(day.getTime());
  result.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return result;
}

/** Localized local date of a stored instant (e.g. "29 October 2026"). */
export function formatDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

/** Localized local time of day of a stored instant, hours and minutes (e.g. "00:30"). */
export function formatTimeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Localized local date and time of a stored instant (e.g. "29 October 2026 at 00:30"). */
export function formatDateTime(iso: string): string {
  return `${formatDateLong(iso)} at ${formatTimeOfDay(iso)}`;
}

/** Local time of day of a stored UTC instant, hours and minutes (e.g. "14:32"). */
export function formatStartTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/**
 * Seconds from `startedAt` to `endedAt` (stored UTC instants), never negative;
 * undefined without an end or when either instant is unparsable. Not rounded:
 * `formatDuration` rounds, as it does for the day screen's durations.
 */
export function durationSeconds(startedAt: string, endedAt: string | null): number | undefined {
  if (endedAt === null) return undefined;
  const ms = Date.parse(endedAt) - Date.parse(startedAt);
  return Number.isFinite(ms) ? Math.max(0, ms) / 1000 : undefined;
}

/** A recorded duration as whole minutes, at least 1 (e.g. "12 min"). */
export function formatDuration(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/** An estimated duration as whole minutes, at least 1 (e.g. "12 min"); the caller says it is an estimate. */
export function formatMinutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/**
 * When a session started: "Started today at 14:32", otherwise
 * "Started 21 Oct, 14:32" (with the year when it is not the current one).
 */
export function formatStartedAt(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const time = date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return `Started today at ${time}`;
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (date.getFullYear() !== now.getFullYear()) options.year = "numeric";
  return `Started ${date.toLocaleDateString(undefined, options)}, ${time}`;
}
