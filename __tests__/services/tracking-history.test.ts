import {
  deleteSession,
  getExerciseHistory,
  getLatestExerciseSessionStart,
  completeSession,
  getTrackingState,
  hasExerciseHistory,
  lastFeedbackForExercise,
  lastWeightForSet,
  startSession,
  updateSet,
} from "@/services/tracking";
import { createPlan, modifyPlan } from "@/services/workout";
import { localDaysRange } from "@/utils/date";

import { ex, exerciseId, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { at, withTimeZone, ZONES } from "../../test/time";

const day = (d: number, hour = 10) => `2026-10-${String(d).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00.000Z`;

const A3 = planInput({ title: "P", exercises: [ex("A", { sets: 3 })] });

/** The weights a new session of `plan` starts its sets at: their seeds (or 0), in plan and set order. */
async function seededWeights(plan: number): Promise<number[]> {
  const state = await getTrackingState(plan);
  return (state?.exercises ?? []).flatMap((exercise) => exercise.sets.map((set) => set.weight));
}

describe("seeds", () => {
  test("SH-01 R-SES-SEED: each set's seed comes from the most recent completed session with that set index", async () => {
    const plan = await createPlan(A3);
    await trackSession(plan, { at: day(1), sets: [[10, 20, 30]] });
    await trackSession(plan, { at: day(2), sets: [[11, 21, 31]] });
    expect(await seededWeights(plan)).toEqual([11, 21, 31]);
  });

  test("SH-02 R-SES-SEED R-DB-WEIGHT: a set added later starts at 0 with no history", async () => {
    const plan = await createPlan(A3);
    await trackSession(plan, { at: day(1), sets: [[10, 20, 30]] });
    const clone = await modifyPlan(plan, planInput({ title: "P", exercises: [ex("A", { sets: 4 })] }));
    expect(await seededWeights(clone)).toEqual([10, 20, 30, 0]);
    expect((await getTrackingState(clone))?.exercises[0].sets[3]).toMatchObject({ hasHistory: false, weight: 0 });
  });

  test("SH-03 R-SES-SEED: a 0 weight in the newest session wins over an older non-zero weight", async () => {
    const plan = await createPlan(A3);
    await trackSession(plan, { at: day(1), sets: [[10, 20, 30]] });
    await trackSession(plan, { at: day(2), sets: [[0, 0, 0]] });
    expect(await seededWeights(plan)).toEqual([0, 0, 0]);
  });

  test("SH-04 R-SES-SEED: an in-progress session never seeds", async () => {
    const plan = await createPlan(A3);
    await trackSession(plan, { at: day(1), sets: [[10, 20, 30]] });
    await trackSession(plan, { at: day(2), end: null, sets: [[99, 99, 99]] });
    expect((await getTrackingState(plan))?.exercises[0].sets[0].seed).toBe(10);
    expect(await lastWeightForSet(plan, exerciseId("A"), 1)).toBe(10);
  });

  test("SH-05 R-SES-SEED: an older session supplies set 3 when the newest had only 2 sets", async () => {
    const plan = await createPlan(A3);
    await trackSession(plan, { at: day(1), sets: [[10, 20, 30]] });
    const two = await modifyPlan(plan, planInput({ title: "P", exercises: [ex("A", { sets: 2 })] }));
    await trackSession(two, { at: day(2), sets: [[11, 21]] });
    const three = await modifyPlan(two, A3);
    expect(await seededWeights(three)).toEqual([11, 21, 30]);
  });

  test("SH-06 R-SES-SEED: seeds cross versions of the chain", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(v1, { at: day(1), sets: [[10]] });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("A", { sets: 1, reps: 9 })] }));
    const v3 = await modifyPlan(v2, planInput({ title: "P", exercises: [ex("A", { sets: 1, reps: 10 })] }));
    expect(await seededWeights(v3)).toEqual([10]);
  });

  test("SH-07 R-SES-SEED: after a reorder, seeds follow the exercise, not the position", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 }), ex("B", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), sets: [[10], [20]] });
    const clone = await modifyPlan(plan, planInput({ title: "P", exercises: [ex("B", { sets: 1 }), ex("A", { sets: 1 })] }));
    expect(await seededWeights(clone)).toEqual([20, 10]);
  });

  test("SH-08 R-SES-SEED: sets reduced 5 to 3 and back to 5: sets 4 and 5 seed from the older 5-set session", async () => {
    const five = planInput({ title: "P", exercises: [ex("A", { sets: 5 })] });
    const plan = await createPlan(five);
    await trackSession(plan, { at: day(1), sets: [[1, 2, 3, 4, 5]] });
    const three = await modifyPlan(plan, A3);
    await trackSession(three, { at: day(2), sets: [[6, 7, 8]] });
    const backToFive = await modifyPlan(three, five);
    expect(await seededWeights(backToFive)).toEqual([6, 7, 8, 4, 5]);
  });

  test("SH-09 R-SES-SEED: with equal started_at, the higher session id wins", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), sets: [[10]], feedback: ["lower id"] });
    await trackSession(plan, { at: day(1), sets: [[20]], feedback: ["higher id"] });
    expect(await seededWeights(plan)).toEqual([20]);
    expect(await lastFeedbackForExercise(plan, exerciseId("A"))).toBe("higher id");
  });

  test("SH-10 R-SES-SEED: editing an old session does not change seeds unless that session is the newest", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    const old = await trackSession(plan, { at: day(1), sets: [[10]] });
    const newest = await trackSession(plan, { at: day(2), sets: [[20]] });
    await updateSet(old, 1, 1, { weight: 99 });
    expect(await seededWeights(plan)).toEqual([20]);
    await updateSet(newest, 1, 1, { weight: 21 });
    expect(await seededWeights(plan)).toEqual([21]);
  });
});

describe("feedback prefill", () => {
  test("SH-11 R-SES-FEEDBACK: the prefill comes from the newest completed session containing the exercise, across versions", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), feedback: ["old"] });
    await trackSession(plan, { at: day(2), feedback: ["new"] });
    const clone = await modifyPlan(plan, planInput({ title: "P", exercises: [ex("A", { sets: 2 })] }));
    const session = await startSession(clone);
    expect(sessionFeedback(session)).toEqual(["new"]);
  });

  test("SH-12 R-SES-FEEDBACK: when that session's feedback is NULL, the prefill is NULL and older text is not brought back", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), feedback: ["old"] });
    await trackSession(plan, { at: day(2), feedback: [null] });
    const session = await startSession(plan);
    expect(sessionFeedback(session)).toEqual([null]);
  });

  test("SH-13 R-SES-FEEDBACK R-SES-SEED: when the newest session does not contain the exercise, seeds and feedback come from the older one", async () => {
    const both = planInput({ title: "P", exercises: [ex("A", { sets: 1 }), ex("B", { sets: 1 })] });
    const plan = await createPlan(both);
    await trackSession(plan, { at: day(1), sets: [[10], [20]], feedback: ["a", "b"] });
    const withoutB = await modifyPlan(plan, planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(withoutB, { at: day(2), sets: [[11]], feedback: ["a2"] });
    const again = await modifyPlan(withoutB, both);
    expect(await seededWeights(again)).toEqual([11, 20]);
    const session = await startSession(again);
    expect(sessionFeedback(session)).toEqual(["a2", "b"]);
  });
});

describe("chain scope and identities", () => {
  test("SH-14 R-SES-HISTORY R-DB-EXERCISE: nothing comes from another chain using the same Exercise row", async () => {
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(other, { at: day(1), sets: [[99]], feedback: ["other"] });
    const mine = await createPlan(planInput({ title: "Mine", exercises: [ex("A", { sets: 1 })] }));
    const a = exerciseId("A");
    expect(await lastWeightForSet(mine, a, 1)).toBeNull();
    expect(await lastFeedbackForExercise(mine, a)).toBeNull();
    expect(await getExerciseHistory(mine, a)).toEqual([]);
    const session = await startSession(mine);
    expect(await seededWeights(mine)).toEqual([0]);
    expect(sessionSets(session)).toEqual([]);
    expect(sessionFeedback(session)).toEqual([null]);
  });

  test("SH-15 SG-2 R-SES-SEED: a renamed exercise has no seeds, and renamed back the seeds return", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("Squat", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), sets: [[100]] });
    const renamed = await modifyPlan(plan, planInput({ title: "P", exercises: [ex("squat", { sets: 1 })] }));
    expect(await seededWeights(renamed)).toEqual([0]);
    const back = await modifyPlan(renamed, planInput({ title: "P", exercises: [ex("Squat", { sets: 1 })] }));
    expect(await seededWeights(back)).toEqual([100]);
  });

  test("SH-16 SG-3 R-SES-SEED: the same exercise twice shares seeds, and set 1 of position 1 takes position 2's set 1 of the newest session", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 }), ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), sets: [[10], [20]], feedback: ["first", "second"] });
    expect(await seededWeights(plan)).toEqual([20, 20]);
    expect(await lastFeedbackForExercise(plan, exerciseId("A"))).toBe("second");
  });
});

describe("history reads", () => {
  test("SH-17 R-SES-HISTORY: every set of the completed sessions of all versions, oldest first, tagged with the version", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 2 })] }));
    await trackSession(v1, { at: day(1), sets: [[{ reps: 5, weight: 10 }, 0]] });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(v2, { at: day(2), sets: [[20]] });
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(other, { at: day(3), sets: [[99]] });
    at(day(4));
    await trackSession(v2, { at: day(4), end: null, sets: [[77]] });

    const s1 = { sets: 2, reps: 8, rir: 2, restSecs: 90 };
    const s2 = { sets: 1, reps: 8, rir: 2, restSecs: 90 };
    expect(await getExerciseHistory(v2, exerciseId("A"))).toEqual([
      { planVersionId: v1, settings: s1, date: day(1), setIdx: 1, reps: 5, weight: 10 },
      { planVersionId: v1, settings: s1, date: day(1), setIdx: 2, reps: 8, weight: 0 },
      { planVersionId: v2, settings: s2, date: day(2), setIdx: 1, reps: 8, weight: 20 },
    ]);
    expect(await getExerciseHistory(v1, exerciseId("A"))).toHaveLength(3);
    expect(await getExerciseHistory(999, exerciseId("A"))).toEqual([]);
  });

  test("SH-24 R-SES-HISTORY: each set carries the sets, reps, RIR and rest of its own version, a version with other settings included", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1, reps: 10, rir: 2, restSecs: 90 })] }));
    await trackSession(v1, { at: day(1), sets: [[50]] });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("A", { sets: 2, reps: 8, rir: 1, restSecs: 120 })] }));
    await trackSession(v2, { at: day(2), sets: [[55, 57.5]] });
    const history = await getExerciseHistory(v2, exerciseId("A"));
    expect(history.map((point) => [point.planVersionId, point.settings])).toEqual([
      [v1, { sets: 1, reps: 10, rir: 2, restSecs: 90 }],
      [v2, { sets: 2, reps: 8, rir: 1, restSecs: 120 }],
      [v2, { sets: 2, reps: 8, rir: 1, restSecs: 120 }],
    ]);
  });

  test("SH-24 R-SES-HISTORY: an exercise held twice by a plan tags each set with its own row's settings", async () => {
    const plan = await createPlan(
      planInput({ title: "P", exercises: [ex("A", { sets: 1, reps: 5 }), ex("B", { sets: 1 }), ex("A", { sets: 1, reps: 12 })] }),
    );
    await trackSession(plan, { at: day(1), sets: [[100], [20], [60]] });
    const history = await getExerciseHistory(plan, exerciseId("A"));
    expect(history.map((point) => [point.weight, point.settings.reps])).toEqual([
      [100, 5],
      [60, 12],
    ]);
  });

  test("SH-18 R-SES-HISTORY R-SES-DELETE: a deleted session disappears from history and seeds", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), sets: [[10]] });
    const newest = await trackSession(plan, { at: day(2), sets: [[20]], feedback: ["gone"] });
    await deleteSession(newest);
    expect((await getExerciseHistory(plan, exerciseId("A"))).map((point) => point.weight)).toEqual([10]);
    expect(await lastWeightForSet(plan, exerciseId("A"), 1)).toBe(10);
    expect(await lastFeedbackForExercise(plan, exerciseId("A"))).toBeNull();
  });

  test("SH-19 R-SES-SEED R-SES-FEEDBACK: lastWeightForSet and lastFeedbackForExercise match what a new session is seeded with", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 2 })] }));
    await trackSession(plan, { at: day(1), sets: [[10, 20]], feedback: ["fb"] });
    const a = exerciseId("A");
    const session = await startSession(plan);
    const seeded = await seededWeights(plan);
    expect(seeded).toEqual([await lastWeightForSet(plan, a, 1), await lastWeightForSet(plan, a, 2)]);
    expect(sessionFeedback(session)).toEqual([await lastFeedbackForExercise(plan, a)]);
    expect(await lastWeightForSet(plan, a, 3)).toBeNull();
  });
});

describe.each(ZONES)("history range in %s", (zone) => {
  test("SH-20 R-SES-HISTORY R-SES-DAY: a range of local days includes both ends and leaves the days outside", async () => {
    await withTimeZone(zone, async () => {
      const local = (m: number, d: number, h = 12, min = 0) => new Date(2026, m - 1, d, h, min).toISOString();
      const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
      await trackSession(plan, { at: new Date(2025, 11, 31, 12).toISOString(), sets: [[1]] });
      await trackSession(plan, { at: local(1, 1), sets: [[2]] });
      await trackSession(plan, { at: local(3, 31, 23, 30), end: local(3, 31, 23, 45), sets: [[3]] });
      await trackSession(plan, { at: local(4, 1), sets: [[4]] });
      const a = exerciseId("A");

      const range = localDaysRange(new Date(2026, 0, 1), new Date(2026, 2, 31));
      expect((await getExerciseHistory(plan, a, range)).map((point) => point.weight)).toEqual([2, 3]);
      expect((await getExerciseHistory(plan, a)).map((point) => point.weight)).toEqual([1, 2, 3, 4]);
    });
  });
});

describe("history range across the UTC date", () => {
  test("SH-20 R-SES-HISTORY R-SES-DAY: in Rome, 00:30 on 1 Jan is inside a range starting 1 Jan and outside one ending 31 Dec", async () => {
    await withTimeZone("Europe/Rome", async () => {
      const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
      // 31 Dec in the UTC text.
      await trackSession(plan, { at: "2025-12-31T23:30:00.000Z", sets: [[5]] });
      const a = exerciseId("A");
      const startingJan = localDaysRange(new Date(2026, 0, 1), new Date(2026, 0, 31));
      const endingDec = localDaysRange(new Date(2025, 11, 1), new Date(2025, 11, 31));
      expect(await getExerciseHistory(plan, a, startingJan)).toHaveLength(1);
      expect(await getExerciseHistory(plan, a, endingDec)).toHaveLength(0);
    });
  });
});

describe("the latest session in a window", () => {
  const A = "2026-01-01T00:00:00.000Z";
  const dayAfter = (n: number) => new Date(Date.parse(A) + n * 86_400_000).toISOString();
  const B = dayAfter(60);

  test("SH-21 R-SES-LATEST-IN-WINDOW: the latest completed session inside the window", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    for (const n of [10, 40, 100]) await trackSession(plan, { at: dayAfter(n) });
    expect(await getLatestExerciseSessionStart(plan, exerciseId("A"), A, B)).toBe(dayAfter(40));
  });

  test("SH-21 R-SES-LATEST-IN-WINDOW: the latest one in the window may be on an archived version", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(v1, { at: dayAfter(40) });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("A", { sets: 2 })] }));
    expect(await getLatestExerciseSessionStart(v2, exerciseId("A"), A, B)).toBe(dayAfter(40));
  });

  test("SH-21 R-SES-LATEST-IN-WINDOW: a later session in the window with no set of the exercise is ignored", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 }), ex("B", { sets: 1 })] }));
    await trackSession(v1, { at: dayAfter(10) });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("B", { sets: 1 })] }));
    await trackSession(v2, { at: dayAfter(40) });
    expect(await getLatestExerciseSessionStart(v2, exerciseId("A"), A, B)).toBe(dayAfter(10));
  });

  test("SH-21 R-SES-LATEST-IN-WINDOW: none in the window, or only a session in progress, gives null", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: dayAfter(100) });
    const a = exerciseId("A");
    expect(await getLatestExerciseSessionStart(plan, a, A, B)).toBeNull();
    await trackSession(plan, { at: dayAfter(30), end: null });
    expect(await getLatestExerciseSessionStart(plan, a, A, B)).toBeNull();
  });

  test("SH-21 R-SES-LATEST-IN-WINDOW: A is excluded and B is included", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: A });
    const a = exerciseId("A");
    expect(await getLatestExerciseSessionStart(plan, a, A, B)).toBeNull();
    await trackSession(plan, { at: B });
    expect(await getLatestExerciseSessionStart(plan, a, A, B)).toBe(B);
  });

  test("SH-21 R-SES-LATEST-IN-WINDOW: a session of another chain inside the window is ignored", async () => {
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(other, { at: dayAfter(30) });
    const mine = await createPlan(planInput({ title: "Mine", exercises: [ex("A", { sets: 1 })] }));
    expect(await getLatestExerciseSessionStart(mine, exerciseId("A"), A, B)).toBeNull();
  });

  test("SH-21 R-SES-LATEST-IN-WINDOW: a missing plan gives null", async () => {
    expect(await getLatestExerciseSessionStart(999, 1, A, B)).toBeNull();
  });
});

describe("whether any history exists", () => {
  test("SH-22 R-SES-HAS-HISTORY: true for sets on any version of the chain, whatever their date", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(v1, { at: "2001-01-01T10:00:00.000Z" });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("A", { sets: 2 })] }));
    expect(await hasExerciseHistory(v2, exerciseId("A"))).toBe(true);
    expect(await hasExerciseHistory(v1, exerciseId("A"))).toBe(true);
  });

  test("SH-22 R-SES-HAS-HISTORY: false for sets only in a session in progress", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), end: null });
    expect(await hasExerciseHistory(plan, exerciseId("A"))).toBe(false);
  });

  test("SH-22 R-SES-HAS-HISTORY: false for sets only in another chain, and when the plan does not exist", async () => {
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(other, { at: day(1) });
    const mine = await createPlan(planInput({ title: "Mine", exercises: [ex("A", { sets: 1 })] }));
    expect(await hasExerciseHistory(mine, exerciseId("A"))).toBe(false);
    expect(await hasExerciseHistory(999, exerciseId("A"))).toBe(false);
  });
});

describe("sets not performed", () => {
  // Completing early stores the sets left with 0 reps, at their seed (or 0).
  async function completedEarly() {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 2 }), ex("B", { sets: 1 })] }));
    await trackSession(plan, { at: day(1), sets: [[50, 60], [{ reps: 0, weight: 0 }]] });
    const early = await trackSession(plan, { at: day(2), end: null, sets: [[52.5]] });
    at(day(2, 11));
    await completeSession(early);
    return plan;
  }

  test("SH-23 R-SES-HISTORY R-SES-COMPLETE: graph history leaves out sets with 0 reps, so an early completion does not move a session's weights", async () => {
    const plan = await completedEarly();
    expect((await getExerciseHistory(plan, exerciseId("A"))).map(({ date, setIdx, weight }) => [date, setIdx, weight])).toEqual([
      [day(1), 1, 50],
      [day(1), 2, 60],
      [day(2), 1, 52.5],
    ]);
  });

  test("SH-23 R-SES-HAS-HISTORY R-SES-LATEST-IN-WINDOW: an exercise whose sets were never performed has no history and no session in a window", async () => {
    const plan = await completedEarly();
    const b = exerciseId("B");
    expect(await hasExerciseHistory(plan, b)).toBe(false);
    expect(await getExerciseHistory(plan, b)).toEqual([]);
    expect(await getLatestExerciseSessionStart(plan, b, day(0), day(30))).toBeNull();
    expect(await getLatestExerciseSessionStart(plan, exerciseId("A"), day(0), day(30))).toBe(day(2));
  });

  test("SH-23 R-SES-SEED: seeds still come from sets that were not performed", async () => {
    const plan = await completedEarly();
    expect(await seededWeights(plan)).toEqual([52.5, 60, 0]);
  });
});
