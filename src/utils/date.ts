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
