import type { TrackingSet, TrackingState } from "@/services/types";
import { updateAt } from "@/utils/array";
import { sliderRange } from "@/utils/slider";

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
  /** When the session started, as stored (a UTC instant). */
  startedAt: string;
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

/**
 * Whether the set behind timer `t` is completed: its timer reached zero
 * (ringing, then done) or was skipped. From that moment the set is recorded
 * and read-only on the tracking screen.
 */
export function isCompleted(t: TimerState): boolean {
  return t.status === "ringing" || isOver(t);
}

/**
 * Whether every timer of an exercise is consumed (ringing, done or skipped),
 * so every set is recorded: its feedback is then view-only (R-TRK-13).
 */
export function exerciseDone(row: TimerState[]): boolean {
  return row.length > 0 && row.every(isCompleted);
}

/**
 * Index of the set an exercise's block opens on: the first set whose timer
 * is not completed, or the last set when every one is (0 for no sets).
 */
export function firstOpenSet(row: TimerState[]): number {
  const open = row.findIndex((t) => !isCompleted(t));
  return open === -1 ? Math.max(0, row.length - 1) : open;
}

/** Whether `timers` has the given status anywhere. */
export function anyTimer(timers: Timers, status: TimerState["status"]): boolean {
  return timers.some((row) => row.some((t) => t.status === status));
}

/**
 * Whether timer `i` of exercise `e` may be started or skipped. Timers run in
 * order within each exercise, and exercises do not wait for one another (they
 * can be interleaved): it must be idle, no timer of the session may be running
 * or ringing, and every earlier timer of the same exercise must be done or
 * skipped.
 */
export function canActOn(timers: Timers, e: number, i: number): boolean {
  if (timers[e]?.[i]?.status !== "idle") return false;
  if (anyTimer(timers, "running") || anyTimer(timers, "ringing")) return false;
  return timers[e].slice(0, i).every(isOver);
}

/**
 * Whether set `i` of exercise `e` can be un-recorded by holding its finished
 * badge: it is stored, its timer is done or skipped, and every later set of
 * the exercise is unstored with an idle timer (so no running or ringing timer
 * would land on a gap, R-SES-RECORD).
 */
export function canUndoAt(timers: Timers, state: TrackingState, e: number, i: number): boolean {
  const sets = state.exercises[e]?.sets;
  const row = timers[e];
  const t = row?.[i];
  if (!sets?.[i]?.stored || !t || !isOver(t)) return false;
  return sets.slice(i + 1).every((set, k) => !set.stored && row[i + 1 + k]?.status === "idle");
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

/**
 * A running timer's final countdown: its last 10 s, or all of it when its rest
 * is 10 s or shorter. A tap on its badge then ends the rest early.
 */
export const FINAL_WINDOW_MS = 10_000;

/** Whether timer `t` is running and in its final countdown at `now`. */
export function inFinalWindow(t: TimerState | undefined, now: number): boolean {
  return t?.status === "running" && t.endsAt - now <= FINAL_WINDOW_MS;
}

/**
 * Where the final countdown starts, as a fraction of a `totalMs` rest (the
 * bar's progress): 5/6 for 60 s, 0 for a rest of 10 s or shorter.
 */
export function finalWindowStart(totalMs: number): number {
  return totalMs > 0 ? Math.max(0, 1 - FINAL_WINDOW_MS / totalMs) : 0;
}

/**
 * How far a running timer's bar is filled at wall-clock `now`: the time
 * elapsed over its `totalMs` rest, from its wall-clock `endsAt`, in 0..1
 * (full for a rest of 0). Read on every frame, so the bar keeps up with the
 * time the device slept, unlike an animation's clock.
 */
export function elapsedFraction(endsAt: number, totalMs: number, now: number): number {
  "worklet";
  if (totalMs <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - (endsAt - now) / totalMs));
}

/** `timers` with every ringing timer set to done (the alarm has ended). */
export function silenced(timers: Timers): Timers {
  return timers.map((row) => row.map((t): TimerState => (t.status === "ringing" ? { status: "done" } : t)));
}

/**
 * Finishes every running timer whose end has passed at `at`: in `next` it rings
 * on a live tick, and goes straight to done when `silent` (it expired while the
 * screen was away). `expired` lists those timers as `[e, i]`, in screen order.
 */
export function expireTimers(
  timers: Timers,
  at: number,
  silent: boolean,
): { next: Timers; expired: [number, number][] } {
  const expired: [number, number][] = [];
  const next = timers.map((row, e) =>
    row.map((t, i): TimerState => {
      if (t.status === "running" && t.endsAt <= at) {
        expired.push([e, i]);
        return { status: silent ? "done" : "ringing" };
      }
      return t;
    }),
  );
  return { next, expired };
}

/** Whether a cached entry still has the shape of the plan's sets. */
export function timersFit(timers: Timers, state: TrackingState): boolean {
  return (
    timers.length === state.exercises.length &&
    timers.every((row, e) => row.length === state.exercises[e].sets.length)
  );
}

/** Whether `weight` lies outside the slider range around `seed` for an exercise's slider `step`. */
export function outsideRange(seed: number, step: number, weight: number): boolean {
  const range = sliderRange(seed, step);
  return weight < range.min || weight > range.max;
}

/**
 * The slider centre a set starts with: the history seed (0 without history),
 * unless the session holds a weight outside its range (typed earlier), which
 * then re-centres it, as it did when typed. `step` is the exercise's slider
 * step.
 */
export function initialSeed(set: TrackingSet, step: number): number {
  const seed = set.seed ?? 0;
  return outsideRange(seed, step, set.weight) ? set.weight : seed;
}

/**
 * `weight` entered on set `i` of exercise `e`: `next` is the data with it
 * applied, `writes` the `setIdx` of each set to record it on. A weight outside
 * the slider's range re-centres it. The first change of set 1 without history
 * during this screen visit cascades the value and the centre to every set
 * without history below it; any other change touches only its own set. The
 * entered set is always written, a cascaded one only when its weight changes.
 */
export function weightChange(
  data: Loaded,
  e: number,
  i: number,
  weight: number,
): { next: Loaded; writes: number[] } {
  const { sets, sliderStep } = data.state.exercises[e];
  const centre = outsideRange(data.seeds[e][i], sliderStep, weight) ? weight : data.seeds[e][i];
  const cascades = i === 0 && !sets[0].hasHistory && !data.cascaded[e];
  const touched = (j: number) => j === i || (cascades && j > i && !sets[j].hasHistory);
  return {
    next: {
      ...withSets(data, e, () => sets.map((s, j) => (touched(j) ? { ...s, weight } : s))),
      seeds: updateAt(data.seeds, e, (row) => row.map((sd, j) => (touched(j) ? centre : sd))),
      cascaded: cascades ? updateAt(data.cascaded, e, () => true) : data.cascaded,
    },
    writes: sets.filter((s, j) => j === i || (touched(j) && s.weight !== weight)).map((s) => s.setIdx),
  };
}
