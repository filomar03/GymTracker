import {
  completeSession,
  getTrackingState,
  isTrackingPlan,
  recordSet,
  setFeedback,
  startSession,
  unrecordSet,
  updateSet,
} from "@/services/tracking";
import { createPlan, deletePlan, modifyPlan } from "@/services/workout";

import { allowNaNBind, expectRejectedUnchanged, recordWrites, sql } from "../../test/db";
import { createChain, ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { allowInconsistentDb } from "../../test/invariants";
import { at } from "../../test/time";

const NOW = "2026-10-21T10:00:00.000Z";

async function started(input = planInput({ exercises: [ex("A", { sets: 2 }), ex("B", { sets: 1 })] })) {
  at(NOW);
  const plan = await createPlan(input);
  const session = await startSession(plan);
  return { plan, session };
}

/** A started session of A (2 sets) and B (1 set) with every set stored at the target reps and 0, as Replay edits them. */
async function recorded() {
  const started_ = await started();
  await recordSet(started_.session, 1, 1, 8, 0);
  await recordSet(started_.session, 1, 2, 8, 0);
  await recordSet(started_.session, 2, 1, 8, 0);
  return started_;
}

const sessionRow = (id: number) => sql<{ started_at: string; ended_at: string | null; workout_id: number }>("SELECT * FROM Session WHERE id = ?", [id])[0];

describe("session lifecycle", () => {
  test("SS-01 R-SES-START: a start mirrors the plan with one session exercise each, no set, started_at now and ended_at NULL", async () => {
    const { plan, session } = await started(planInput({ exercises: [ex("A", { sets: 2, reps: 5 }), ex("B", { sets: 1, reps: 3 })] }));
    expect(sessionRow(session)).toMatchObject({ workout_id: plan, started_at: NOW, ended_at: null });
    expect(sessionSets(session)).toEqual([]);
    expect(sql("SELECT id FROM SessionExercise WHERE session_id = ?", [session])).toHaveLength(2);
  });

  test("SS-02 R-INV-4 R-SES-START: a start is rejected while any session is in progress, on the same plan or another", async () => {
    const { plan, session } = await started();
    const other = await createPlan(planInput({ title: "Other" }));
    const message = `Cannot start a session: session ${session} ("Push") is still in progress`;
    await expectRejectedUnchanged(() => startSession(plan), message);
    await expectRejectedUnchanged(() => startSession(other), message);
  });

  test("SS-02 R-SES-START: a start is rejected for an archived or a missing plan", async () => {
    const [archived] = await createChain(2);
    await expectRejectedUnchanged(
      () => startSession(archived),
      `Cannot start a session: plan ${archived} is archived, only active plans can be tracked`,
    );
    await expectRejectedUnchanged(() => startSession(999), "Cannot start a session: plan 999 does not exist");
  });

  test("SS-02 SG-11 R-SES-START: a start is rejected for a NaN plan", async () => {
    allowNaNBind();
    await expectRejectedUnchanged(() => startSession(NaN), "Cannot start a session: plan NaN does not exist");
  });

  test("SS-03 R-SES-RECORD: updateSet with reps only, weight only, both and nothing touches only what is given", async () => {
    const { session } = await recorded();
    await updateSet(session, 1, 1, { reps: 5 });
    expect(sessionSets(session)[0]).toEqual([1, 1, 5, 0]);
    await updateSet(session, 1, 1, { weight: 40 });
    expect(sessionSets(session)[0]).toEqual([1, 1, 5, 40]);
    await updateSet(session, 1, 2, { reps: 6, weight: 45 });
    expect(sessionSets(session)[1]).toEqual([1, 2, 6, 45]);
    const log = recordWrites();
    await updateSet(session, 1, 1, {});
    expect(log.writes()).toEqual([]);
  });

  test.each([62.12345, 0.0005, 99.9996, 1.0005, 0.0004])("SS-04 R-DB-WEIGHT: a weight of %d is stored rounded to 3 decimals", async (weight) => {
    const { session } = await recorded();
    await updateSet(session, 1, 1, { weight });
    expect(sessionSets(session)[0][3]).toBe(Math.round(weight * 1000) / 1000);
  });

  test("SS-04 R-DB-WEIGHT: the examples of the spec round as expected", async () => {
    const { session } = await recorded();
    await updateSet(session, 1, 1, { weight: 62.12345 });
    expect(sessionSets(session)[0][3]).toBe(62.123);
    await updateSet(session, 1, 1, { weight: 0.0005 });
    expect(sessionSets(session)[0][3]).toBe(0.001);
  });

  test("SS-05 R-DB-WEIGHT: weight 0 is accepted, and -0 is accepted and reads back as 0", async () => {
    const { session } = await recorded();
    await updateSet(session, 1, 1, { weight: 5 });
    await updateSet(session, 1, 1, { weight: 0 });
    expect(sessionSets(session)[0][3]).toBe(0);
    await updateSet(session, 1, 1, { weight: -0 });
    expect(sessionSets(session)[0][3]).toBe(0);
  });

  const INVALID_PATCHES: [string, { reps?: number; weight?: number }, RegExp][] = [
    ["reps of -1", { reps: -1 }, /^Reps must be a whole number of 0 or more, got -1$/],
    ["reps of 1.5", { reps: 1.5 }, /^Reps must be a whole number of 0 or more, got 1.5$/],
    ["reps of NaN", { reps: NaN }, /^Reps must be a whole number of 0 or more, got NaN$/],
    ["reps of null", { reps: null as unknown as number }, /^Reps must be a whole number of 0 or more, got null$/],
    ["a weight of -0.1", { weight: -0.1 }, /^Weight must be 0 or more, got -0.1$/],
    ["a weight of NaN", { weight: NaN }, /^Weight must be 0 or more, got NaN$/],
    ["a weight of Infinity", { weight: Infinity }, /^Weight must be 0 or more, got Infinity$/],
    ["a weight of null", { weight: null as unknown as number }, /^Weight must be 0 or more, got null$/],
  ];

  test.each(INVALID_PATCHES)("SS-06 R-SES-RECORD: %s is rejected unchanged with its message", async (_name, patch, message) => {
    const { session } = await started();
    await expectRejectedUnchanged(() => updateSet(session, 1, 1, patch), message);
  });

  test.each([0, 3, 1.5, NaN])("SS-06 R-SES-RECORD: position %p is rejected unchanged", async (position) => {
    const { session } = await started();
    await expectRejectedUnchanged(
      () => updateSet(session, position, 1, { reps: 1 }),
      `Session ${session} has no exercise at position ${position}`,
    );
    await expectRejectedUnchanged(
      () => setFeedback(session, position, "x"),
      `Session ${session} has no exercise at position ${position}`,
    );
  });

  test.each([0, 3])("SS-06 R-SES-RECORD: set %d of a 2-set exercise is rejected unchanged", async (setIdx) => {
    const { session } = await started();
    await expectRejectedUnchanged(
      () => updateSet(session, 1, setIdx, { reps: 1 }),
      `Session ${session} exercise 1 has no set ${setIdx}`,
    );
  });

  test("SS-06 R-SES-RECORD: an unknown session is rejected unchanged", async () => {
    await expectRejectedUnchanged(() => updateSet(999, 1, 1, { reps: 1 }), "Session 999 does not exist");
    await expectRejectedUnchanged(() => setFeedback(999, 1, "x"), "Session 999 does not exist");
  });

  test.failing("SS-07 KB-6 R-DB-WEIGHT: a weight of 1e306 is rejected by the service or stored finite", async () => {
    const { session } = await started();
    let serviceError: Error | undefined;
    try {
      await updateSet(session, 1, 1, { weight: 1e306 });
    } catch (error) {
      serviceError = error as Error;
    }
    // The strict adapter stopping an Infinity bind is the harness catching the bug, not the service rejecting it.
    expect(serviceError?.message ?? "").not.toMatch(/Strict bind/);
    expect(Number.isFinite(sessionSets(session)[0][3])).toBe(true);
  });

  test("SS-08 R-SES-RECORD: position follows plan order, not insertion order", async () => {
    const { plan, session } = await recorded();
    const swap = (a: number, b: number) =>
      sql("UPDATE WorkoutExercise SET position = ? WHERE workout_id = ? AND position = ?", [b, plan, a]);
    swap(1, 9);
    swap(2, 1);
    swap(9, 2);
    await updateSet(session, 1, 1, { weight: 11 });
    await setFeedback(session, 1, "first in plan order");
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 11],
      [2, 1, 8, 0],
      [2, 2, 8, 0],
    ]);
    expect(sessionFeedback(session)).toEqual(["first in plan order", null]);
  });

  test.each(["", "  ", "\n", null])("SS-09 R-SES-RECORD: feedback of %j stores NULL", async (feedback) => {
    const { session } = await started();
    await setFeedback(session, 1, "text");
    await setFeedback(session, 1, feedback);
    expect(sessionFeedback(session)[0]).toBeNull();
  });

  test.each(["  spaces kept  ", "x".repeat(10_000)])("SS-09 R-SES-RECORD: text is stored exactly (%#)", async (feedback) => {
    const { session } = await started();
    await setFeedback(session, 1, feedback);
    expect(sessionFeedback(session)[0]).toBe(feedback);
  });

  test("SS-10 R-SES-COMPLETE: completing sets the end to now, and completing again keeps the original", async () => {
    const { session } = await started();
    at("2026-10-21T11:00:00.000Z");
    await completeSession(session);
    expect(sessionRow(session).ended_at).toBe("2026-10-21T11:00:00.000Z");
    at("2026-10-21T12:00:00.000Z");
    await completeSession(session);
    expect(sessionRow(session).ended_at).toBe("2026-10-21T11:00:00.000Z");
    await expectRejectedUnchanged(() => completeSession(999), "Session 999 does not exist");
  });

  test("SS-23 R-SES-RECORD: recordSet stores the next set in order, with its reps and the weight rounded to 3 decimals", async () => {
    const { session } = await started();
    await recordSet(session, 1, 1, 8, 60);
    await recordSet(session, 1, 2, 8, 62.12345);
    await recordSet(session, 2, 1, 0, 0);
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 60],
      [1, 2, 8, 62.123],
      [2, 1, 0, 0],
    ]);
  });

  test("SS-23 R-SES-RECORD: a gap in the exercise is refused, writing nothing", async () => {
    const { session } = await started();
    await expectRejectedUnchanged(
      () => recordSet(session, 1, 2, 8, 60),
      "Set 1 of exercise 1 must be stored before set 2",
    );
  });

  test("SS-23 R-SES-RECORD: a set of a later exercise is accepted while an earlier exercise has unstored sets", async () => {
    const { session } = await started();
    await recordSet(session, 2, 1, 6, 40);
    expect(sessionSets(session)).toEqual([[2, 1, 6, 40]]);
    await recordSet(session, 1, 1, 8, 60);
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 60],
      [2, 1, 6, 40],
    ]);
  });

  test("SS-28 R-SES-RECORD R-SES-COMPLETE: interleaved exercises are all stored, and completing fills only the rest with 0 reps", async () => {
    const { session } = await started(planInput({ exercises: [ex("A", { sets: 2 }), ex("B", { sets: 2 })] }));
    await recordSet(session, 1, 1, 8, 60);
    await recordSet(session, 2, 1, 6, 40);
    await recordSet(session, 1, 2, 7, 62.5);
    await expectRejectedUnchanged(() => recordSet(session, 2, 3, 6, 40), "Exercise 2 has no set 3 (it has 2)");
    await completeSession(session);
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 60],
      [1, 2, 7, 62.5],
      [2, 1, 6, 40],
      [2, 2, 0, 0],
    ]);
  });

  test("SS-31 R-DB-RIR R-TRK-3: every set of an exercise reports its plan exercise's RIR target, and a clone's sets report the clone's", async () => {
    at(NOW);
    const v1 = await createPlan(planInput({ exercises: [ex("A", { sets: 3, rir: 1 }), ex("B", { sets: 2, rir: 4 })] }));
    await trackSession(v1, { at: "2026-10-01T10:00:00.000Z" });
    const v2 = await modifyPlan(v1, planInput({ exercises: [ex("A", { sets: 3, rir: 3 }), ex("B", { sets: 2, rir: 4 })] }));
    at(NOW);
    await startSession(v2);
    const state = await getTrackingState(v2);
    expect(state?.exercises.map((exercise) => exercise.sets.map((set) => set.targetRir))).toEqual([
      [3, 3, 3],
      [4, 4],
    ]);
  });

  test("SS-32 R-HOME-5 R-HOME-7: isTrackingPlan is true for the tracked plan and for its clone after a mid-session modify, false for another plan, a missing plan or with no session", async () => {
    const other = await createPlan(planInput({ title: "Other" }));
    expect(isTrackingPlan(other)).toBe(false);
    const { plan, session } = await started();
    expect(isTrackingPlan(plan)).toBe(true);
    expect(isTrackingPlan(other)).toBe(false);
    expect(isTrackingPlan(999)).toBe(false);
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("A", { sets: 3 }), ex("B", { sets: 1 })] }));
    expect(clone).not.toBe(plan);
    expect(isTrackingPlan(clone)).toBe(true);
    expect(isTrackingPlan(plan)).toBe(true);
    at("2026-10-21T11:00:00.000Z");
    await completeSession(session);
    expect(isTrackingPlan(plan)).toBe(false);
    expect(isTrackingPlan(clone)).toBe(false);
  });

  test("SS-29 R-SES-RECORD: unrecordSet deletes an exercise's last stored set, which can then be stored again with new values; other exercises and the feedback stay", async () => {
    const { session } = await started();
    await recordSet(session, 1, 1, 8, 60);
    await recordSet(session, 1, 2, 7, 62.5);
    await recordSet(session, 2, 1, 6, 40);
    await setFeedback(session, 1, "heavy");
    const startedAt = sessionRow(session).started_at;
    const log = recordWrites();
    await unrecordSet(session, 1, 2);
    expect(log.writes()).toEqual([{ table: "SessionSet", operation: "DELETE", rowId: 2, changed: [] }]);
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 60],
      [2, 1, 6, 40],
    ]);
    expect(sessionFeedback(session)).toEqual(["heavy", null]);
    expect(sessionRow(session)).toMatchObject({ started_at: startedAt, ended_at: null });
    // The set is open again, and then the set before it is the last stored one.
    await recordSet(session, 1, 2, 5, 65);
    expect(sessionSets(session)).toContainEqual([1, 2, 5, 65]);
    await unrecordSet(session, 1, 2);
    await unrecordSet(session, 1, 1);
    expect(sessionSets(session)).toEqual([[2, 1, 6, 40]]);
  });

  test("SS-30 R-SES-RECORD: unrecordSet refuses an earlier set, an unstored set, an unknown exercise or index, writing nothing", async () => {
    const { session } = await started();
    await recordSet(session, 1, 1, 8, 60);
    await recordSet(session, 1, 2, 7, 62.5);
    await expectRejectedUnchanged(() => unrecordSet(session, 1, 1), "Set 1 of exercise 1 is not its last stored set");
    await expectRejectedUnchanged(() => unrecordSet(session, 2, 1), "Set 1 of exercise 2 is not stored");
    await expectRejectedUnchanged(() => unrecordSet(session, 3, 1), `Session ${session} has no exercise at position 3`);
    await expectRejectedUnchanged(() => unrecordSet(session, 1.5, 1), `Session ${session} has no exercise at position 1.5`);
    for (const setIdx of [0, 3, 1.5, NaN]) {
      await expectRejectedUnchanged(() => unrecordSet(session, 1, setIdx), `Exercise 1 has no set ${setIdx} (it has 2)`);
    }
  });

  test("SS-30 R-SES-RECORD R-SES-COMPLETE: unrecordSet refuses a completed or missing session, writing nothing", async () => {
    const { session } = await recorded();
    await completeSession(session);
    await expectRejectedUnchanged(() => unrecordSet(session, 1, 2), `Session ${session} is already completed`);
    await expectRejectedUnchanged(() => unrecordSet(999, 1, 1), "Session 999 does not exist");
  });

  test("SS-23 R-SES-RECORD: a set already stored is refused and keeps its values", async () => {
    const { session } = await started();
    await recordSet(session, 1, 1, 8, 60);
    await expectRejectedUnchanged(() => recordSet(session, 1, 1, 5, 70), "Set 1 of exercise 1 is already stored");
    expect(sessionSets(session)).toEqual([[1, 1, 8, 60]]);
  });

  test.each([0, 3, 1.5, NaN])("SS-23 R-SES-RECORD: set %p of a 2-set exercise is refused unchanged", async (setIdx) => {
    const { session } = await started();
    await expectRejectedUnchanged(() => recordSet(session, 1, setIdx, 8, 60), `Exercise 1 has no set ${setIdx} (it has 2)`);
  });

  test.each([0, 3, 1.5, NaN])("SS-23 R-SES-RECORD: position %p is refused unchanged", async (position) => {
    const { session } = await started();
    await expectRejectedUnchanged(
      () => recordSet(session, position, 1, 8, 60),
      `Session ${session} has no exercise at position ${position}`,
    );
  });

  test.each(INVALID_PATCHES)("SS-23 R-SES-RECORD: %s is refused unchanged with its message", async (_name, patch, message) => {
    const { session } = await started();
    const reps = "reps" in patch ? (patch.reps as number) : 8;
    const weight = "weight" in patch ? (patch.weight as number) : 60;
    await expectRejectedUnchanged(() => recordSet(session, 1, 1, reps, weight), message);
  });

  test("SS-23 R-SES-RECORD: an unknown or a completed session is refused unchanged", async () => {
    await expectRejectedUnchanged(() => recordSet(999, 1, 1, 8, 60), "Session 999 does not exist");
    const { session } = await started();
    await completeSession(session);
    await expectRejectedUnchanged(() => recordSet(session, 1, 1, 8, 60), `Session ${session} is already completed`);
  });

  test("SS-24 R-SES-COMPLETE: completing stores every unstored set with 0 reps and the supplied weight, else the seed, else 0", async () => {
    at("2026-10-14T10:00:00.000Z");
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 4 }), ex("B", { sets: 2 })] }));
    await trackSession(plan, { at: "2026-10-14T10:00:00.000Z", sets: [[50, 55, 60, 65], [30]] });
    at(NOW);
    const session = await startSession(plan);
    await recordSet(session, 1, 1, 8, 52.5);
    await recordSet(session, 1, 2, 8, 57.5);
    at("2026-10-21T11:00:00.000Z");
    await completeSession(session, [[undefined, undefined, 62.5], [undefined, 0]]);
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 52.5],
      [1, 2, 8, 57.5],
      [1, 3, 0, 62.5],
      [1, 4, 0, 65],
      [2, 1, 0, 30],
      [2, 2, 0, 0],
    ]);
    expect(sessionRow(session).ended_at).toBe("2026-10-21T11:00:00.000Z");
  });

  test("SS-24 R-SES-COMPLETE R-HOME-7: completing with no values stores every set with 0 reps and its seed, or 0 without one", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-14T10:00:00.000Z", sets: [[40]] });
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("A", { sets: 2 })] }));
    at(NOW);
    const session = await startSession(clone);
    await completeSession(session);
    expect(sessionSets(session)).toEqual([
      [1, 1, 0, 40],
      [1, 2, 0, 0],
    ]);
  });

  test("SS-24 R-SES-COMPLETE: completing an already completed session stores nothing and keeps its end", async () => {
    const { session } = await started();
    at("2026-10-21T11:00:00.000Z");
    await completeSession(session);
    const before = sessionSets(session);
    at("2026-10-21T12:00:00.000Z");
    const log = recordWrites();
    await completeSession(session, [[99, 99], [99]]);
    expect(log.writes()).toEqual([]);
    expect(sessionSets(session)).toEqual(before);
    expect(sessionRow(session).ended_at).toBe("2026-10-21T11:00:00.000Z");
  });

  test.each([-1, NaN, Infinity])("SS-24 R-SES-COMPLETE: a supplied weight of %d is refused, storing nothing and leaving the session in progress", async (weight) => {
    const { session } = await started();
    await expectRejectedUnchanged(() => completeSession(session, [[weight]]), `Weight must be 0 or more, got ${weight}`);
  });

  test.failing("SS-11 KB-12 R-SES-COMPLETE R-DB-TIME: completing after the clock moved back does not store an end before the start", async () => {
    allowInconsistentDb("ended-before-started");
    const { session } = await started();
    at("2026-10-21T09:00:00.000Z");
    await completeSession(session);
    const { started_at, ended_at } = sessionRow(session);
    expect(ended_at! >= started_at).toBe(true);
  });
});

describe("tracking state", () => {
  test("SS-12 R-TRK-1: a missing plan gives null", async () => {
    expect(await getTrackingState(999)).toBeNull();
  });

  test("SS-12 R-TRK-1: the plan's own in-progress values are overlaid", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 2, restSecs: 45 })] }));
    const session = await trackSession(plan, { at: NOW, end: null, sets: [[{ reps: 3, weight: 20 }]], feedback: ["f"] });
    const state = await getTrackingState(plan);
    expect(state?.plan).toEqual({ id: plan, title: "Push" });
    expect(state?.exercises[0].feedback).toBe("f");
    expect(state?.exercises[0].sets[0]).toEqual({
      setIdx: 1,
      targetReps: 8,
      targetRir: 2,
      reps: 3,
      weight: 20,
      stored: true,
      hasHistory: false,
      seed: undefined,
      sliderMin: 0,
      sliderMax: 100,
      sliderStep: 1,
      restSecs: 45,
      isLast: false,
    });
    expect(state?.exercises[0].sets[1]).toMatchObject({ setIdx: 2, reps: 8, weight: 0, stored: false, isLast: true });
    expect(session).toBeGreaterThan(0);
  });

  test("SS-12 R-TRK-1 R-SES-RECORD: stored sets report stored with their values, the others unstored with seed and target reps", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 4, reps: 6 }), ex("B", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-14T10:00:00.000Z", sets: [[50, 55, 60, 65], [30]] });
    const session = await trackSession(plan, { at: NOW, end: null, sets: [[{ reps: 5, weight: 52.5 }, 57.5]] });
    const [a, b] = (await getTrackingState(plan))!.exercises;
    expect(a.sets.map(({ stored, reps, weight }) => ({ stored, reps, weight }))).toEqual([
      { stored: true, reps: 5, weight: 52.5 },
      { stored: true, reps: 6, weight: 57.5 },
      { stored: false, reps: 6, weight: 60 },
      { stored: false, reps: 6, weight: 65 },
    ]);
    expect(b.sets[0]).toMatchObject({ stored: false, reps: 8, weight: 30 });
    expect(sessionSets(session)).toHaveLength(2);
  });

  test("SS-12 R-TRK-1: another plan's in-progress session gives the fresh state", async () => {
    const mine = await createPlan(planInput({ title: "Mine", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(mine, { at: "2026-10-20T10:00:00.000Z", sets: [[30]], feedback: ["last"] });
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(other, { at: NOW, end: null, sets: [[99]] });
    const state = await getTrackingState(mine);
    expect(state?.exercises[0].sets[0]).toMatchObject({ reps: 8, weight: 30, seed: 30, hasHistory: true });
    expect(state?.exercises[0].feedback).toBe("last");
  });

  test("SS-12 R-TRK-4: slider bounds come from the seed, not the current weight", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-20T10:00:00.000Z", sets: [[60]] });
    const session = await trackSession(plan, { at: NOW, end: null });
    await recordSet(session, 1, 1, 8, 200);
    expect((await getTrackingState(plan))?.exercises[0].sets[0]).toMatchObject({
      weight: 200,
      seed: 60,
      hasHistory: true,
      sliderMin: 55,
      sliderMax: 65,
      sliderStep: 0.5,
    });
  });

  test("SS-12 R-TRK-4: a seeded set spans seed ± 10 of its exercise's slider step", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 1 }), ex("B", { sets: 1, sliderStep: 2.5 })] }));
    await trackSession(plan, { at: "2026-10-20T10:00:00.000Z", sets: [[100], [60]] });
    const [a, b] = (await getTrackingState(plan))!.exercises;
    expect(a.sets[0]).toMatchObject({ seed: 100, sliderMin: 95, sliderMax: 105, sliderStep: 0.5 });
    expect(b.sets[0]).toMatchObject({ seed: 60, sliderMin: 35, sliderMax: 85, sliderStep: 2.5 });
  });

  test("SS-12 R-TRK-4: an unseeded set is 0..100 in steps of 1, whatever its exercise's slider step", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 1, sliderStep: 2.5 })] }));
    expect((await getTrackingState(plan))!.exercises[0].sets[0]).toMatchObject({
      hasHistory: false,
      sliderMin: 0,
      sliderMax: 100,
      sliderStep: 1,
    });
  });

  test("SS-12 R-TRK-7: hasHistory, seed, isLast, restSecs and targetReps are correct", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 1, reps: 5, restSecs: 30 })] }));
    await trackSession(plan, { at: "2026-10-20T10:00:00.000Z", sets: [[0]] });
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("A", { sets: 2, reps: 6, restSecs: 40 })] }));
    const [first, second] = (await getTrackingState(clone))!.exercises[0].sets;
    expect(first).toMatchObject({ hasHistory: true, seed: 0, targetReps: 6, restSecs: 40, isLast: false, sliderMin: 0, sliderMax: 100, sliderStep: 1 });
    expect(second).toMatchObject({ hasHistory: false, seed: undefined, targetReps: 6, restSecs: 40, isLast: true });
  });

  test("SS-12 R-TRK-1: it works on an archived plan that holds the session", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: NOW, end: null, sets: [[12]] });
    await deletePlan(plan);
    expect((await getTrackingState(plan))?.exercises[0].sets[0].weight).toBe(12);
  });

  test("SS-13 R-TRK-1: a clone whose chain's in-progress session sits on an older version gets the fresh state", async () => {
    const original = await createPlan(planInput({ exercises: [ex("A", { sets: 1 })] }));
    await trackSession(original, { at: NOW, end: null, sets: [[{ reps: 2, weight: 77 }]] });
    const clone = await modifyPlan(original, planInput({ exercises: [ex("A", { sets: 1, reps: 10 })] }));
    expect((await getTrackingState(clone))?.exercises[0].sets[0]).toMatchObject({
      reps: 10,
      weight: 0,
      hasHistory: false,
    });
  });
});
