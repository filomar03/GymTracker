import { sliderRange } from "@/services/tracking";
import type { TrackingSet, TrackingState } from "@/services/types";
import {
  anyTimer,
  canActOn,
  expireTimers,
  idleTimers,
  initialSeed,
  isFinished,
  outsideRange,
  silenced,
  timerKeyFor,
  timersFit,
  weightChange,
  withSets,
  withTimer,
  type Loaded,
  type TimerState,
  type Timers,
} from "@/utils/tracking-timers";

const idle: TimerState = { status: "idle" };
const running: TimerState = { status: "running", endsAt: 1000 };
const ringing: TimerState = { status: "ringing" };
const done: TimerState = { status: "done" };
const skipped: TimerState = { status: "skipped" };

function set(overrides: Partial<TrackingSet> = {}): TrackingSet {
  return {
    setIdx: 1,
    targetReps: 8,
    reps: 8,
    weight: 0,
    hasHistory: false,
    sliderMin: 0,
    sliderMax: 100,
    restSecs: 90,
    isLast: false,
    ...overrides,
  };
}

const state = (shape: number[]): TrackingState => ({
  plan: { id: 1, title: "P" },
  exercises: shape.map((sets, e) => ({
    name: `E${e}`,
    feedback: null,
    sets: Array.from({ length: sets }, (_, i) => set({ setIdx: i + 1 })),
  })),
});

describe("canActOn", () => {
  test("U-09 R-TRK-8: only an idle timer is actionable", () => {
    expect(canActOn([[idle]], 0, 0)).toBe(true);
    for (const timer of [done, skipped, ringing, running]) expect(canActOn([[timer]], 0, 0)).toBe(false);
  });

  test("U-09 R-TRK-8: any running or ringing timer blocks every timer", () => {
    expect(canActOn([[done, idle], [running]], 0, 1)).toBe(false);
    expect(canActOn([[done, idle], [ringing]], 0, 1)).toBe(false);
  });

  test("U-09 R-TRK-8: an unfinished timer in an earlier exercise or an earlier set blocks", () => {
    expect(canActOn([[idle, idle]], 0, 1)).toBe(false);
    expect(canActOn([[idle], [idle]], 1, 0)).toBe(false);
    expect(canActOn([[done, idle], [idle]], 1, 0)).toBe(false);
  });

  test("U-09 R-TRK-8: done and skipped unblock", () => {
    expect(canActOn([[done, idle]], 0, 1)).toBe(true);
    expect(canActOn([[skipped, idle]], 0, 1)).toBe(true);
    expect(canActOn([[done, skipped], [idle]], 1, 0)).toBe(true);
    expect(canActOn([[done], [idle, idle]], 1, 0)).toBe(true);
  });

  test("U-09 R-TRK-8: an out-of-range exercise or set is false", () => {
    expect(canActOn([[idle]], 5, 0)).toBe(false);
    expect(canActOn([[idle]], 0, 5)).toBe(false);
    expect(canActOn([], 0, 0)).toBe(false);
  });
});

describe("timer state machine", () => {
  test("U-10 R-TRK-7: isFinished is ringing, done or skipped", () => {
    expect([idle, running, ringing, done, skipped].map(isFinished)).toEqual([false, false, true, true, true]);
  });

  test("U-10 R-TRK-7: anyTimer looks across every exercise", () => {
    const timers: Timers = [[idle], [done, running]];
    expect(anyTimer(timers, "running")).toBe(true);
    expect(anyTimer(timers, "ringing")).toBe(false);
  });

  test("U-10 R-TRK-11: silenced turns only ringing into done", () => {
    expect(silenced([[idle, running, ringing, done, skipped]])).toEqual([[idle, running, done, done, skipped]]);
  });

  test("U-10 R-TRK-12: timersFit requires the shape of the plan's sets", () => {
    expect(timersFit([[idle, idle], [idle]], state([2, 1]))).toBe(true);
    expect(timersFit([[idle, idle]], state([2, 1]))).toBe(false);
    expect(timersFit([[idle], [idle]], state([2, 1]))).toBe(false);
  });

  test("U-10 R-TRK-7: idleTimers has one idle timer per set", () => {
    expect(idleTimers(state([2, 1]))).toEqual([[idle, idle], [idle]]);
  });

  test("U-10: withTimer and withSets never mutate their input", () => {
    const timers: Timers = [[idle, idle]];
    expect(withTimer(timers, 0, 1, done)).toEqual([[idle, done]]);
    expect(timers).toEqual([[idle, idle]]);

    const data: Loaded = {
      sessionId: 1,
      timerKey: "k",
      state: state([1]),
      seeds: [[0]],
      feedback: [""],
      cascaded: [false],
    };
    const next = withSets(data, 0, (sets) => sets.map((s) => ({ ...s, weight: 5 })));
    expect(next.state.exercises[0].sets[0].weight).toBe(5);
    expect(data.state.exercises[0].sets[0].weight).toBe(0);
  });
});

describe("seeds and keys", () => {
  test("U-11 R-TRK-4: outsideRange bounds are inclusive", () => {
    expect(outsideRange(60, 30)).toBe(false);
    expect(outsideRange(60, 90)).toBe(false);
    expect(outsideRange(60, 29.5)).toBe(true);
    expect(outsideRange(60, 90.5)).toBe(true);
    expect(outsideRange(0, 100)).toBe(false);
    expect(outsideRange(0, 100.5)).toBe(true);
  });

  test("U-11 R-TRK-6: initialSeed is 0 without history, re-centres outside the range and keeps the seed inside it", () => {
    expect(initialSeed(set({ weight: 50 }))).toBe(0);
    expect(initialSeed(set({ weight: 150 }))).toBe(150);
    expect(initialSeed(set({ seed: 60, hasHistory: true, weight: 70 }))).toBe(60);
    expect(initialSeed(set({ seed: 60, hasHistory: true, weight: 200 }))).toBe(200);
  });

  test("U-11 R-TRK-12: timerKeyFor differs for the same id with a different start", () => {
    const first = timerKeyFor({ id: 1, startedAt: "2026-10-21T10:00:00.000Z" });
    const second = timerKeyFor({ id: 1, startedAt: "2026-10-21T10:00:01.000Z" });
    expect(first).not.toBe(second);
    expect(timerKeyFor({ id: 1, startedAt: "2026-10-21T10:00:00.000Z" })).toBe(first);
  });

  test.each([
    [60, 30, 90],
    [0, 0, 100],
    [0.5, 0.25, 0.75],
    [0.001, 0.0005, 0.0015],
  ])("U-12 R-TRK-4: sliderRange(%d) is %d..%d", (seed, min, max) => {
    expect(sliderRange(seed)).toEqual({ min, max });
  });
});

describe("expireTimers", () => {
  const AT = 1000;
  const after: TimerState = { status: "running", endsAt: AT + 1 };

  test("U-23 R-TRK-11: on a live tick a timer that has reached its end rings, the boundary included", () => {
    const { next, expired } = expireTimers([[{ status: "running", endsAt: AT }, { status: "running", endsAt: AT - 1 }, after]], AT, false);
    expect(next).toEqual([[ringing, ringing, after]]);
    expect(expired).toEqual([[0, 0], [0, 1]]);
  });

  test("U-23 R-TRK-11: a timer that expired while the screen was away goes straight to done", () => {
    const { next, expired } = expireTimers([[running], [after]], AT, true);
    expect(next).toEqual([[done], [after]]);
    expect(expired).toEqual([[0, 0]]);
  });

  test("U-23 R-TRK-10: expired timers are listed in screen order across exercises", () => {
    const { expired } = expireTimers([[done, running], [running], [idle, running]], AT, false);
    expect(expired).toEqual([[0, 1], [1, 0], [2, 1]]);
  });

  test("U-23 R-TRK-10: only running timers expire, and the input is left alone", () => {
    const timers: Timers = [[idle, ringing, done, skipped, after]];
    const copy = JSON.parse(JSON.stringify(timers));
    const { next, expired } = expireTimers(timers, AT, false);
    expect(expired).toEqual([]);
    expect(next).toEqual(copy);
    expect(timers).toEqual(copy);
  });
});

describe("weightChange", () => {
  /** One exercise per entry; each set is `[weight, hasHistory]`, its centre the weight. */
  const loaded = (...exercises: [number, boolean][][]): Loaded => ({
    sessionId: 7,
    timerKey: "7@t",
    state: {
      plan: { id: 1, title: "P" },
      exercises: exercises.map((sets, e) => ({
        name: `E${e}`,
        feedback: null,
        sets: sets.map(([weight, hasHistory], i) => set({ setIdx: i + 1, weight, hasHistory })),
      })),
    },
    seeds: exercises.map((sets) => sets.map(([weight]) => weight)),
    feedback: exercises.map(() => ""),
    cascaded: exercises.map(() => false),
  });
  const weights = (data: Loaded, e = 0) => data.state.exercises[e].sets.map((s) => s.weight);

  test("U-24 R-TRK-5: the first change of set 1 without history cascades to the sets without history below it", () => {
    const { next, writes } = weightChange(loaded([[0, false], [0, false], [40, true], [0, false]]), 0, 0, 50);
    expect(weights(next)).toEqual([50, 50, 40, 50]);
    expect(writes).toEqual([1, 2, 4]);
    expect(next.cascaded).toEqual([true]);
  });

  test("U-24 R-TRK-5: a cascaded set already holding the value is not written, the entered set always is", () => {
    expect(weightChange(loaded([[50, false], [50, false], [10, false]]), 0, 0, 50).writes).toEqual([1, 3]);
  });

  test("U-24 R-TRK-5: set 1 cascades once per screen visit", () => {
    const first = weightChange(loaded([[0, false], [0, false]]), 0, 0, 50).next;
    const { next, writes } = weightChange(first, 0, 0, 60);
    expect(weights(next)).toEqual([60, 50]);
    expect(writes).toEqual([1]);
    expect(next.cascaded).toBe(first.cascaded);
  });

  test("U-24 R-TRK-5: set 1 with history, and any set below it, touch only their own set", () => {
    const withHistory = weightChange(loaded([[40, true], [0, false]]), 0, 0, 50);
    expect(weights(withHistory.next)).toEqual([50, 0]);
    expect(withHistory.writes).toEqual([1]);
    expect(withHistory.next.cascaded).toEqual([false]);

    const below = weightChange(loaded([[0, false], [0, false], [0, false]]), 0, 1, 50);
    expect(weights(below.next)).toEqual([0, 50, 0]);
    expect(below.writes).toEqual([2]);
    expect(below.next.cascaded).toEqual([false]);
  });

  test("U-24 R-TRK-5: only the exercise changed is touched, each exercise cascading on its own", () => {
    const { next, writes } = weightChange(loaded([[0, false], [0, false]], [[0, false], [0, false]]), 1, 0, 50);
    expect(weights(next, 0)).toEqual([0, 0]);
    expect(weights(next, 1)).toEqual([50, 50]);
    expect(next.cascaded).toEqual([false, true]);
    expect(writes).toEqual([1, 2]);
  });

  test("U-24 R-TRK-4 R-TRK-6: a weight outside the range re-centres its set, one inside keeps the centre", () => {
    const data = loaded([[60, true], [60, true]]);
    expect(weightChange(data, 0, 1, 90).next.seeds).toEqual([[60, 60]]);
    expect(weightChange(data, 0, 1, 30).next.seeds).toEqual([[60, 60]]);
    expect(weightChange(data, 0, 1, 90.5).next.seeds).toEqual([[60, 90.5]]);
    expect(weightChange(data, 0, 1, 29.5).next.seeds).toEqual([[60, 29.5]]);
  });

  test("U-24 R-TRK-5 R-TRK-6: a cascade carries the centre to the sets it reaches", () => {
    const { next } = weightChange(loaded([[0, false], [0, false], [40, true]]), 0, 0, 500);
    expect(next.seeds).toEqual([[500, 500, 40]]);
    expect(weightChange(loaded([[0, false], [0, false]]), 0, 0, 50).next.seeds).toEqual([[0, 0]]);
  });

  test("U-24 R-TRK-5: the input is left alone", () => {
    const data = loaded([[0, false], [0, false]]);
    const copy = JSON.parse(JSON.stringify(data));
    weightChange(data, 0, 0, 50);
    expect(data).toEqual(copy);
  });
});
