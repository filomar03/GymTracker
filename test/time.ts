/**
 * Time and time zone control (design D7).
 */

declare const __setProcessTimeZone: (tz: string) => void;

/** The zones the locality tests run over (catalogue §3.10). */
export const ZONES = [
  "UTC",
  "Europe/Rome",
  "America/Los_Angeles",
  "Asia/Kolkata",
  "Asia/Kathmandu",
  "Pacific/Kiritimati",
] as const;

export type Zone = (typeof ZONES)[number];

/** Global setup puts the whole run on UTC. */
let currentTimeZone = "UTC";

/**
 * Fake timers that leave the microtask queue alone, so `await` keeps working.
 * Idempotent, and a clock `renderRouter` already faked stays as it is.
 */
export function fakeClock(): void {
  const installed = (setTimeout as unknown as { clock?: unknown }).clock !== undefined;
  if (!installed) jest.useFakeTimers({ doNotFake: ["nextTick", "queueMicrotask"] });
}

/** Sets the clock to `iso` (fake timers from then on). A backward move is just an earlier `at`. */
export function at(iso: string): void {
  fakeClock();
  jest.setSystemTime(new Date(iso));
}

/** Moves the clock forward without running timers. */
export function advanceClock(ms: number): void {
  fakeClock();
  jest.setSystemTime(Date.now() + ms);
}

/** Switches the process's time zone. Throws if the platform ignored it, instead of passing vacuously. */
export function setTimeZone(tz: string): void {
  __setProcessTimeZone(tz);
  currentTimeZone = tz;
  const now = new Date();
  const local = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", minute: "numeric", hourCycle: "h23" });
  const expected = local.format(now);
  const actual = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (actual !== expected) {
    throw new Error(`TZ=${tz} was ignored: local time is ${actual}, expected ${expected}`);
  }
}

/** Runs `fn` with the process in time zone `tz`, then goes back to the previous zone. */
export async function withTimeZone<T>(tz: string, fn: () => T | Promise<T>): Promise<T> {
  const previous = currentTimeZone;
  setTimeZone(tz);
  try {
    return await fn();
  } finally {
    setTimeZone(previous);
  }
}
