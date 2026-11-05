/** Hour `hour` (0-23) moved by `delta` hours, wrapping past midnight both ways. */
export function stepHour(hour: number, delta: number): number {
  return (((hour + delta) % 24) + 24) % 24;
}

/** Minute `minute` (0-59) moved by `delta` minutes, wrapping within the hour (the hour never changes). */
export function stepMinute(minute: number, delta: number): number {
  return (((minute + delta) % 60) + 60) % 60;
}

/** A number as two digits ("05"). */
export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}
