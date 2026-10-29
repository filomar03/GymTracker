import { sliderRange } from "@/services/tracking";
import type { TrackingSet, TrackingState } from "@/services/types";
import { updateAt } from "@/utils/array";

/**
 * `ringing`, `done` and `skipped` are all finished: the set is recorded and
 * the timer can't be started again. `ringing` only lasts until the alarm is
 * stopped, then it is `done`.
 */
export type TimerState =
  | { status: "idle" }
  | { status: "running"; endsAt: number }
  | { status: "ringing" }
  | { status: "done" }
  | { status: "skipped" };

/** Per exercise, one timer per set, the last included (`timers[e][i]` follows set `i`). */
export type Timers = TimerState[][];

/**
 * Loaded screen data. `seeds[e][i]` is the slider centre of set `i`: the
 * history seed (0 without history), or a weight typed outside the slider's
 * range, possibly cascaded from set 1. `feedback[e]` is the field's local
 * text.
 */
export interface Loaded {
  sessionId: number;
  /** Key into `timerCache` for this session. */
  timerKey: string;
  state: TrackingState;
  seeds: number[][];
  feedback: string[];
  /** Per exercise, whether set 1 already cascaded during this screen visit. */
  cascaded: boolean[];
}

/**
 * Timer state outlives the screen: leaving for home and resuming keeps the
 * countdowns. It has no DB column by contract.
 *
 * Keyed by session id *and* start time: session ids are SQLite rowids, which
 * are reused once the newest session is deleted (e.g. discarded from home),
 * so the id alone would hand a discarded session's timers to the next one.
 */
export const timerCache = new Map<string, Timers>();

export function timerKeyFor(session: { id: number; startedAt: string }): string {
  return `${session.id}@${session.startedAt}`;
}

export function idleTimers(state: TrackingState): Timers {
  return state.exercises.map((ex) =>
    ex.sets.map((): TimerState => ({ status: "idle" })),
  );
}

/** Done or skipped: the set is recorded and nothing is left to ring. */
function isOver(t: TimerState): boolean {
  return t.status === "done" || t.status === "skipped";
}

export function isFinished(t: TimerState): boolean {
  return t.status === "ringing" || isOver(t);
}

/** Whether `timers` has the given status anywhere. */
export function anyTimer(timers: Timers, status: TimerState["status"]): boolean {
  return timers.some((row) => row.some((t) => t.status === status));
}

/**
 * Whether timer `i` of exercise `e` may be started or skipped. Timers run
 * strictly in screen order across the whole plan: it must be idle, no timer
 * may be running or ringing, and every timer above it on the screen (all
 * timers of earlier exercises, then the earlier timers of the same exercise)
 * must be done or skipped.
 */
export function canActOn(timers: Timers, e: number, i: number): boolean {
  if (timers[e]?.[i]?.status !== "idle") return false;
  if (anyTimer(timers, "running") || anyTimer(timers, "ringing")) return false;
  return timers.slice(0, e).every((row) => row.every(isOver)) && timers[e].slice(0, i).every(isOver);
}

/** `timers` with timer `i` of exercise `e` replaced by `next`. */
export function withTimer(timers: Timers, e: number, i: number, next: TimerState): Timers {
  return updateAt(timers, e, (row) => updateAt(row, i, () => next));
}

/** `data` with exercise `e`'s sets replaced by `update(sets)`. */
export function withSets(
  data: Loaded,
  e: number,
  update: (sets: TrackingSet[]) => TrackingSet[],
): Loaded {
  return {
    ...data,
    state: {
      ...data.state,
      exercises: updateAt(data.state.exercises, e, (ex) => ({ ...ex, sets: update(ex.sets) })),
    },
  };
}

/** `timers` with every ringing timer set to done (the alarm has ended). */
export function silenced(timers: Timers): Timers {
  return timers.map((row) => row.map((t): TimerState => (t.status === "ringing" ? { status: "done" } : t)));
}

/** Whether a cached entry still has the shape of the plan's sets. */
export function timersFit(timers: Timers, state: TrackingState): boolean {
  return (
    timers.length === state.exercises.length &&
    timers.every((row, e) => row.length === state.exercises[e].sets.length)
  );
}

/** Whether `weight` lies outside the slider range around `seed`. */
export function outsideRange(seed: number, weight: number): boolean {
  const range = sliderRange(seed);
  return weight < range.min || weight > range.max;
}

/**
 * The slider centre a set starts with: the history seed (0 without history),
 * unless the session holds a weight outside its range (typed earlier), which
 * then re-centres it, as it did when typed.
 */
export function initialSeed(set: TrackingSet): number {
  const seed = set.seed ?? 0;
  return outsideRange(seed, set.weight) ? set.weight : seed;
}
