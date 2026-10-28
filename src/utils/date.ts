const pad2 = (n: number) => String(n).padStart(2, "0");

/** `YYYY-MM-DD` for a local calendar day (`month` 1-12). */
export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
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

/** A duration as whole minutes, at least 1 (e.g. "≈ 12 min"). */
export function formatMinutes(seconds: number): string {
  return `≈ ${Math.max(1, Math.round(seconds / 60))} min`;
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
