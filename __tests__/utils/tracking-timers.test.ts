import { sliderRange, sliderValueAt, sliderXOf } from "@/utils/slider";
import type { TrackingSet, TrackingState } from "@/services/types";
import {
  anyTimer,
  canActOn,
  canUndoAt,
  expireTimers,
  elapsedFraction,
  FINAL_WINDOW_MS,
  finalWindowStart,
  firstOpenSet,
  idleTimers,
  inFinalWindow,
  initialSeed,
  isCompleted,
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
    targetRir: 2,
    reps: 8,
    weight: 0,
    stored: false,
    hasHistory: false,
    sliderMin: 0,
    sliderMax: 100,
    sliderStep: 0.5,
    restSecs: 90,
    isLast: false,
    ...overrides,
  };
}

const state = (shape: number[]): TrackingState => ({
  plan: { id: 1, title: "P" },
  exercises: shape.map((sets, e) => ({
    name: `E${e}`,
    sliderStep: 0.5,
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

  test("U-09 R-TRK-8: an unfinished earlier set of the same exercise blocks", () => {
    expect(canActOn([[idle, idle]], 0, 1)).toBe(false);
    expect(canActOn([[done, idle], [done, idle, idle]], 1, 2)).toBe(false);
  });

  test("U-09 R-TRK-8: an unfinished earlier exercise does not block", () => {
    expect(canActOn([[idle], [idle]], 1, 0)).toBe(true);
    expect(canActOn([[done, idle], [idle]], 1, 0)).toBe(true);
    expect(canActOn([[idle, idle], [skipped, idle]], 1, 1)).toBe(true);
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
  test("U-10 R-TRK-7: isCompleted is ringing, done or skipped", () => {
    expect([idle, running, ringing, done, skipped].map(isCompleted)).toEqual([false, false, true, true, true]);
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
      startedAt: "2026-10-30T12:00:00.000Z",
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
    expect(outsideRange(60, 0.5, 55)).toBe(false);
    expect(outsideRange(60, 0.5, 65)).toBe(false);
    expect(outsideRange(60, 0.5, 54.5)).toBe(true);
    expect(outsideRange(60, 0.5, 65.5)).toBe(true);
    expect(outsideRange(60, 2.5, 35)).toBe(false);
    expect(outsideRange(60, 2.5, 85.5)).toBe(true);
    expect(outsideRange(0, 2.5, 100)).toBe(false);
    expect(outsideRange(0, 2.5, 100.5)).toBe(true);
  });

  test("U-11 R-TRK-6: initialSeed is 0 without history, re-centres outside the range and keeps the seed inside it", () => {
    expect(initialSeed(set({ weight: 50 }), 0.5)).toBe(0);
    expect(initialSeed(set({ weight: 150 }), 0.5)).toBe(150);
    expect(initialSeed(set({ seed: 60, hasHistory: true, weight: 64 }), 0.5)).toBe(60);
    expect(initialSeed(set({ seed: 60, hasHistory: true, weight: 70 }), 0.5)).toBe(70);
    expect(initialSeed(set({ seed: 60, hasHistory: true, sliderStep: 2.5, weight: 70 }), 2.5)).toBe(60);
  });

  test("U-11 R-TRK-12: timerKeyFor differs for the same id with a different start", () => {
    const first = timerKeyFor({ id: 1, startedAt: "2026-10-21T10:00:00.000Z" });
    const second = timerKeyFor({ id: 1, startedAt: "2026-10-21T10:00:01.000Z" });
    expect(first).not.toBe(second);
    expect(timerKeyFor({ id: 1, startedAt: "2026-10-21T10:00:00.000Z" })).toBe(first);
  });

  test.each([
    [100, 0.5, 95, 105, 0.5],
    [60, 2.5, 35, 85, 2.5],
    [3, 0.5, 0, 8, 0.5],
    [0.1, 0.3, 0, 3.1, 0.3],
    [82.3, 0.5, 77.3, 87.3, 0.5],
  ])("U-12 R-TRK-4: sliderRange(%d, %d) is %d..%d in steps of %d", (seed, step, min, max, rangeStep) => {
    expect(sliderRange(seed, step)).toEqual({ min, max, step: rangeStep });
  });

  test.each([
    [0, 0.5],
    [0, 2.5],
    [-1, 0.5],
    [NaN, 0.5],
  ])("U-12 R-TRK-4: without a seed (%d) sliderRange is 0..100 in steps of 1, whatever the step (%d)", (seed, step) => {
    expect(sliderRange(seed, step)).toEqual({ min: 0, max: 100, step: 1 });
  });

  test.each([0, -2, NaN, Infinity])("U-12 R-TRK-4 R-DB-SLIDER-STEP: an unusable step (%d) counts as 0.5", (step) => {
    expect(sliderRange(100, step)).toEqual({ min: 95, max: 105, step: 0.5 });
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

describe("canUndoAt", () => {
  /** One exercise whose sets are stored as `stored` says. */
  const stateOf = (...stored: boolean[]): TrackingState => ({
    exercises: [{ sets: stored.map((isStored, k) => set({ setIdx: k + 1, stored: isStored })) }],
  }) as unknown as TrackingState;

  test("U-38 R-TRK-8 R-SES-RECORD: true only for the last stored set, done or skipped, with every later set unstored and idle", () => {
    expect(canUndoAt([[done, skipped, idle]], stateOf(true, true, false), 0, 1)).toBe(true);
    expect(canUndoAt([[done, done]], stateOf(true, true), 0, 1)).toBe(true);
    expect(canUndoAt([[skipped]], stateOf(true), 0, 0)).toBe(true);
  });

  test("U-38 R-TRK-8: false for an earlier finished set, and while the next timer runs or rings", () => {
    expect(canUndoAt([[done, skipped, idle]], stateOf(true, true, false), 0, 0)).toBe(false);
    expect(canUndoAt([[done, running]], stateOf(true, false), 0, 0)).toBe(false);
    expect(canUndoAt([[done, ringing]], stateOf(true, true), 0, 0)).toBe(false);
  });

  test("U-38 R-TRK-8: false for a ringing, running or idle timer, an unstored set, and out-of-range indexes", () => {
    expect(canUndoAt([[ringing]], stateOf(true), 0, 0)).toBe(false);
    expect(canUndoAt([[running]], stateOf(false), 0, 0)).toBe(false);
    expect(canUndoAt([[idle]], stateOf(false), 0, 0)).toBe(false);
    expect(canUndoAt([[done]], stateOf(false), 0, 0)).toBe(false);
    expect(canUndoAt([[done]], stateOf(true), 0, 1)).toBe(false);
    expect(canUndoAt([[done]], stateOf(true), 1, 0)).toBe(false);
    expect(canUndoAt([], stateOf(true), 0, 0)).toBe(false);
  });
});

describe("final countdown", () => {
  const NOW = 100_000;
  const endingIn = (ms: number): TimerState => ({ status: "running", endsAt: NOW + ms });

  test("U-40 R-TRK-8: the final countdown is a running timer's last 10 s, its start included", () => {
    expect(FINAL_WINDOW_MS).toBe(10_000);
    expect(inFinalWindow(endingIn(10_000), NOW)).toBe(true);
    expect(inFinalWindow(endingIn(8_000), NOW)).toBe(true);
    expect(inFinalWindow(endingIn(0), NOW)).toBe(true);
    expect(inFinalWindow(endingIn(10_001), NOW)).toBe(false);
    expect(inFinalWindow(endingIn(40_000), NOW)).toBe(false);
  });

  test("U-40 R-TRK-8: a rest of 10 s or less is all final countdown, from its start", () => {
    expect(inFinalWindow(endingIn(10_000), NOW)).toBe(true);
    expect(inFinalWindow(endingIn(5_000), NOW)).toBe(true);
  });

  test("U-40 R-TRK-8: idle, ringing, done and skipped timers, or none, are never in it", () => {
    for (const t of [idle, ringing, done, skipped, undefined]) expect(inFinalWindow(t, NOW)).toBe(false);
  });

  test.each([
    [60_000, 5 / 6],
    [10_000, 0],
    [5_000, 0],
    [0, 0],
  ])("U-41 R-CMP-TIMER: a %d ms rest starts its red fade at %d of the bar", (totalMs, start) => {
    expect(finalWindowStart(totalMs)).toBeCloseTo(start);
  });
});

describe("elapsedFraction", () => {
  const END = 100_000;

  test("U-42 R-TRK-9: the fill is the time elapsed over the rest, from the wall-clock end", () => {
    expect(elapsedFraction(END, 90_000, END - 45_000)).toBeCloseTo(0.5);
    expect(elapsedFraction(END, 90_000, END - 15_000)).toBeCloseTo(5 / 6);
    expect(elapsedFraction(END, 90_000, END - 90_000)).toBe(0);
    expect(elapsedFraction(END, 90_000, END)).toBe(1);
  });

  test("U-42 R-TRK-9: past the end it is full, before the start (the clock moved back) empty, and a rest of 0 is full", () => {
    expect(elapsedFraction(END, 90_000, END + 5_000)).toBe(1);
    expect(elapsedFraction(END, 90_000, END - 200_000)).toBe(0);
    expect(elapsedFraction(END, 0, END - 1_000)).toBe(1);
  });
});

describe("weightChange", () => {
  /** One exercise per entry; each set is `[weight, hasHistory]`, its centre the weight. */
  const loaded = (...exercises: [number, boolean][][]): Loaded => ({
    sessionId: 7,
    startedAt: "2026-10-30T12:00:00.000Z",
    timerKey: "7@t",
    state: {
      plan: { id: 1, title: "P" },
      exercises: exercises.map((sets, e) => ({
        name: `E${e}`,
        sliderStep: 0.5,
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
    expect(weightChange(data, 0, 1, 65).next.seeds).toEqual([[60, 60]]);
    expect(weightChange(data, 0, 1, 55).next.seeds).toEqual([[60, 60]]);
    expect(weightChange(data, 0, 1, 65.5).next.seeds).toEqual([[60, 65.5]]);
    expect(weightChange(data, 0, 1, 54.5).next.seeds).toEqual([[60, 54.5]]);
  });

  test("U-24 R-TRK-4 R-TRK-6: a set re-centred without history uses its exercise's step, not the unseeded step 1", () => {
    const data = loaded([[0, false]]);
    data.state.exercises[0].sets[0].sliderStep = 1;
    data.state.exercises[0].sliderStep = 2.5;
    const centred = weightChange(data, 0, 0, 140).next;
    expect(centred.seeds).toEqual([[140]]);
    expect(weightChange(centred, 0, 0, 165).next.seeds).toEqual([[140]]);
    expect(weightChange(centred, 0, 0, 165.5).next.seeds).toEqual([[165.5]]);
    expect(initialSeed(set({ sliderStep: 1, weight: 140 }), 2.5)).toBe(140);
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

describe("slider finger mapping", () => {
  // 232 dp wide with a 16 dp inset: a 200 dp track.
  const W = 232;
  const I = 16;

  test.each([
    [16, 95],
    [116, 100],
    [216, 105],
    [121, 100.5],
    [0, 95],
    [232, 105],
    [-40, 95],
    [400, 105],
  ])("U-30 R-CMP-SLIDER R-TRK-4: on 95..105 in steps of 0.5, a finger at %d dp is %d", (x, value) => {
    expect(sliderValueAt(x, W, I, { min: 95, max: 105, step: 0.5 })).toBe(value);
  });

  test("U-30 R-CMP-SLIDER R-TRK-4: values land on the native grid, the last position being max even off the grid", () => {
    // 0..8.2 in steps of 0.5: 17 positions after min (ceil(16.4)), the 17th being 8.2.
    const range = { min: 0, max: 8.2, step: 0.5 };
    expect(sliderValueAt(216, W, I, range)).toBe(8.2);
    expect(sliderValueAt(16 + (16 / 17) * 200, W, I, range)).toBe(8);
    expect(sliderValueAt(16 + (1 / 17) * 200, W, I, { min: 0.1, max: 3.1, step: 0.3 })).toBe(0.4);
  });

  test("U-30 R-CMP-SLIDER: an unmeasured slider or an empty range gives min, and sliderXOf the track's start", () => {
    expect(sliderValueAt(100, 0, I, { min: 95, max: 105, step: 0.5 })).toBe(95);
    expect(sliderValueAt(100, W, I, { min: 5, max: 5, step: 0.5 })).toBe(5);
    expect(sliderXOf(5, W, I, { min: 5, max: 5, step: 0.5 })).toBe(I);
  });

  test("U-30 R-CMP-SLIDER: sliderXOf clamps values outside the range to the track's ends", () => {
    expect(sliderXOf(50, W, I, { min: 95, max: 105, step: 0.5 })).toBe(I);
    expect(sliderXOf(500, W, I, { min: 95, max: 105, step: 0.5 })).toBe(W - I);
  });

  test.each([
    [{ min: 95, max: 105, step: 0.5 }, [95, 97.5, 100, 104.5, 105]],
    [{ min: 0, max: 100, step: 1 }, [0, 1, 50, 99, 100]],
    [{ min: 35, max: 85, step: 2.5 }, [35, 37.5, 60, 85]],
    [{ min: 0, max: 8.2, step: 0.5 }, [0, 0.5, 8, 8.2]],
  ])("U-30 R-CMP-SLIDER: sliderXOf is the inverse of sliderValueAt on %o", (range, values) => {
    for (const value of values) {
      expect(sliderValueAt(sliderXOf(value, W, I, range), W, I, range)).toBe(value);
    }
  });
});

describe("the set a block opens on", () => {
  test("U-32 R-TRK-2: isCompleted is true for ringing, done and skipped, false for idle and running", () => {
    expect([idle, running, ringing, done, skipped].map(isCompleted)).toEqual([false, false, true, true, true]);
  });

  test.each([
    ["none completed", [idle, idle, idle], 0],
    ["the first done", [done, idle, idle], 1],
    ["skipped then running", [skipped, running, idle], 1],
    ["a ringing set counts as completed", [done, ringing, idle], 2],
    ["all completed: the last set", [done, skipped, done], 2],
    ["a gap: the first open one", [done, idle, done], 1],
    ["one set, completed", [done], 0],
    ["no sets", [], 0],
  ] as [string, TimerState[], number][])("U-32 R-TRK-2: firstOpenSet with %s is %d", (_name, row, index) => {
    expect(firstOpenSet(row)).toBe(index);
  });
});
