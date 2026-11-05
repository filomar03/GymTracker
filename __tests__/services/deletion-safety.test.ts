import { deleteSession, getDaySessions, sessionInProgress, startSession } from "@/services/tracking";
import {
  createPlan,
  deletePlan,
  getActivePlans,
  modifyPlan,
  reactivatePlan,
  runDeferredHardDelete,
} from "@/services/workout";

import { allowNaNBind, expectRejectedUnchanged, recordWrites, snapshotDb, sql, type Snapshot } from "../../test/db";
import { createChain, ex, planInput, sessionFeedback, sessionSets, startingSets, trackSession } from "../../test/factories";
import { assertDbConsistent } from "../../test/invariants";

const planIds = () => sql<{ id: number }>("SELECT id FROM WorkoutPlan ORDER BY id").map((row) => row.id);
const hiddenOf = (id: number) => sql<{ hidden: number }>("SELECT hidden FROM WorkoutPlan WHERE id = ?", [id])[0]?.hidden;
/** A clone of the tail `id`, with reps that make the list differ. */
const nextVersion = (id: number, version: number) =>
  modifyPlan(id, planInput({ exercises: [ex("Bench press", { reps: 8 + version })] }));
const count = (table: string) => sql<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)[0].n;

describe("deletePlan", () => {
  test("SD-01 R-PLAN-DELETE: a tail with no sessions is hard-deleted with its exercises, and Exercise rows remain", async () => {
    const id = await createPlan(planInput());
    await deletePlan(id);
    expect(planIds()).toEqual([]);
    expect(count("WorkoutExercise")).toBe(0);
    expect(count("Exercise")).toBe(2);
  });

  test("SD-02 R-PLAN-DELETE: a tail with completed sessions is hidden, and every session, exercise and set row is kept", async () => {
    const id = await createPlan(planInput());
    await trackSession(id, { at: "2026-10-21T10:00:00.000Z", sets: [[50]] });
    const before = snapshotDb();
    await deletePlan(id);
    const after = snapshotDb();
    expect(after.WorkoutPlan).toEqual([{ ...before.WorkoutPlan[0], hidden: 1 }]);
    for (const table of ["Exercise", "WorkoutExercise", "Session", "SessionExercise", "SessionSet"] as const) {
      expect(after[table]).toEqual(before[table]);
    }
  });

  test("SD-03 R-PLAN-DELETE: a tail whose only session is in progress is hidden, not deleted", async () => {
    const id = await createPlan(planInput());
    await trackSession(id, { at: "2026-10-21T10:00:00.000Z", end: null });
    await deletePlan(id);
    expect(hiddenOf(id)).toBe(1);
    expect((await sessionInProgress())?.planId).toBe(id);
  });

  test("SD-04 R-PLAN-DELETE: deleting a non-tail, a hidden plan or a missing plan is rejected unchanged", async () => {
    const [root, tail] = await createChain(2);
    await expectRejectedUnchanged(
      () => deletePlan(root),
      `Plan ${root} cannot be deleted: only the active tail of a chain can be deleted`,
    );
    await trackSession(tail, { at: "2026-10-21T10:00:00.000Z" });
    await deletePlan(tail);
    await expectRejectedUnchanged(
      () => deletePlan(tail),
      `Plan ${tail} cannot be deleted: only the active tail of a chain can be deleted`,
    );
    await expectRejectedUnchanged(() => deletePlan(999), "Plan 999 cannot be deleted: it does not exist");
    allowNaNBind();
    await expectRejectedUnchanged(() => deletePlan(NaN), "Plan NaN cannot be deleted: it does not exist");
  });

  test("SD-05 R-PLAN-DEFERRED R-INV-3: the cascade removes session-less ancestors and stops at the first one with a session", async () => {
    const [v1, v2] = await createChain(2);
    await trackSession(v2, { at: "2026-10-21T10:00:00.000Z" });
    const v3 = await nextVersion(v2, 3);
    const v4 = await nextVersion(v3, 4);
    const v5 = await nextVersion(v4, 5);
    await deletePlan(v5);
    expect(planIds()).toEqual([v1, v2]);
    expect(planIds()).not.toContain(v3);
    expect(planIds()).not.toContain(v4);
    expect(hiddenOf(v2)).toBe(1);
    expect(sql("SELECT id FROM WorkoutPlan WHERE parent_id = ?", [v2])).toEqual([]);
    expect(count("Session")).toBe(1);
  });

  test("SD-06 R-PLAN-DEFERRED: when no version has sessions, the whole chain is removed, root included", async () => {
    const chain = await createChain(4);
    await deletePlan(chain[3]);
    expect(planIds()).toEqual([]);
    expect(count("WorkoutExercise")).toBe(0);
  });

  test("SD-07 R-PLAN-DEFERRED R-PLAN-REACTIVATE: the parent of a deleted session-less tail becomes a hidden tail, reachable from Progress", async () => {
    const parent = await createPlan(planInput());
    await trackSession(parent, { at: "2026-10-21T10:00:00.000Z" });
    const tail = await nextVersion(parent, 2);
    await deletePlan(tail);
    expect(planIds()).toEqual([parent]);
    expect(hiddenOf(parent)).toBe(1);
    expect(await getActivePlans()).toEqual([]);
    expect(await getDaySessions("2026-10-21")).toHaveLength(1);
    expect(await reactivatePlan(parent)).toBe(parent);
    expect(hiddenOf(parent)).toBe(0);
  });

  test("SD-09 R-PLAN-DELETE R-SES-DELETE: rows of every other chain and every Exercise row are identical after any delete", async () => {
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("Bench press", { tips: "t" })] }));
    await trackSession(other, { at: "2026-10-01T10:00:00.000Z", sets: [[10]] });
    const [, middle] = await createChain(2, planInput({ title: "Mine", exercises: [ex("Bench press", { tips: "t" })] }));
    const session = await trackSession(middle, { at: "2026-10-02T10:00:00.000Z", end: "2026-10-02T11:00:00.000Z" });
    const tail = await modifyPlan(middle, planInput({ title: "Mine", exercises: [ex("Bench press", { reps: 30 })] }));

    const otherRows = (snapshot: Snapshot) => ({
      plans: snapshot.WorkoutPlan.filter((row) => row.id === other),
      exercises: snapshot.WorkoutExercise.filter((row) => row.workout_id === other),
      sessions: snapshot.Session.filter((row) => row.workout_id === other),
      sessionExercises: snapshot.SessionExercise.filter((row) => row.session_id === 1),
      sets: snapshot.SessionSet.filter((row) => row.sess_ex_id === 1),
      allExercises: snapshot.Exercise,
    });
    const before = otherRows(snapshotDb());

    await deletePlan(tail);
    expect(otherRows(snapshotDb())).toEqual(before);
    await deleteSession(session);
    expect(otherRows(snapshotDb())).toEqual(before);
    expect(planIds()).toEqual([other]);
  });
});

describe("runDeferredHardDelete", () => {
  test("SD-08 R-PLAN-DEFERRED: it does nothing on a missing id, an active plan, a hidden plan with a child or with a session", async () => {
    const active = await createPlan(planInput({ title: "Active" }));
    const [withChild] = await createChain(2, planInput({ title: "With child" }));
    const completed = await createPlan(planInput({ title: "Completed" }));
    await trackSession(completed, { at: "2026-10-21T10:00:00.000Z" });
    await deletePlan(completed);
    const inProgress = await createPlan(planInput({ title: "In progress" }));
    await trackSession(inProgress, { at: "2026-10-22T10:00:00.000Z", end: null });
    await deletePlan(inProgress);

    const log = recordWrites();
    for (const id of [999, active, withChild, completed, inProgress]) await runDeferredHardDelete(id);
    expect(log.writes()).toEqual([]);
  });
});

describe("deleteSession", () => {
  test("SD-10 R-SES-DELETE: it removes exactly its rows, and other sessions of the same plan are untouched", async () => {
    const id = await createPlan(planInput());
    const kept = await trackSession(id, { at: "2026-10-21T10:00:00.000Z", sets: [[10]], feedback: ["kept"] });
    const gone = await trackSession(id, { at: "2026-10-22T10:00:00.000Z", sets: [[20]] });
    const keptSets = sessionSets(kept);
    await deleteSession(gone);
    expect(sql("SELECT id FROM Session")).toEqual([{ id: kept }]);
    expect(sessionSets(kept)).toEqual(keptSets);
    expect(sessionFeedback(kept)).toEqual(["kept", null]);
    expect(sql("SELECT id FROM SessionExercise WHERE session_id = ?", [gone])).toEqual([]);
    expect(count("SessionSet")).toBe(6);
  });

  test("SD-11 R-PLAN-DEFERRED R-SES-DELETE: deleting the last session of an archived tail removes the plan and walks on to session-less ancestors", async () => {
    const [, v2, v3] = await createChain(3);
    const session = await trackSession(v3, { at: "2026-10-21T10:00:00.000Z" });
    await deletePlan(v3);
    await deleteSession(session);
    expect(planIds()).not.toContain(v3);
    expect(planIds()).not.toContain(v2);
    expect(planIds()).toEqual([]);
  });

  test("SD-12 R-PLAN-DEFERRED R-INV-3: deleting the last session of a hidden middle version with a child keeps the plan", async () => {
    const plan = await createPlan(planInput());
    const session = await trackSession(plan, { at: "2026-10-21T10:00:00.000Z" });
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("Other")] }));
    await deleteSession(session);
    expect(planIds()).toEqual([plan, clone]);
    expect(hiddenOf(plan)).toBe(1);
  });

  test("SD-13 R-PLAN-DEFERRED: with two sessions on an archived tail, the first delete keeps the plan and the second removes it", async () => {
    const id = await createPlan(planInput());
    const first = await trackSession(id, { at: "2026-10-21T10:00:00.000Z" });
    const second = await trackSession(id, { at: "2026-10-22T10:00:00.000Z" });
    await deletePlan(id);
    await deleteSession(first);
    expect(planIds()).toEqual([id]);
    assertDbConsistent();
    await deleteSession(second);
    expect(planIds()).toEqual([]);
  });

  test("SD-14 R-SES-DELETE: discarding the in-progress session leaves nothing in progress and runs the deferred delete", async () => {
    const id = await createPlan(planInput());
    const session = await trackSession(id, { at: "2026-10-21T10:00:00.000Z", end: null });
    await deletePlan(id);
    await deleteSession(session);
    expect(await sessionInProgress()).toBeNull();
    expect(planIds()).toEqual([]);
  });

  test("SD-15 R-SES-DELETE: deleting a missing session is rejected unchanged", async () => {
    await expectRejectedUnchanged(() => deleteSession(999), "Session 999 does not exist");
  });

  test("SD-16 R-SES-DELETE: a new session may reuse the newest deleted id, but its rows are fresh", async () => {
    const id = await createPlan(planInput({ exercises: [ex("A", { sets: 1 })] }));
    const old = await trackSession(id, { at: "2026-10-21T10:00:00.000Z", sets: [[{ reps: 3, weight: 70 }]], feedback: ["old"], end: null });
    await deleteSession(old);
    const fresh = await startSession(id);
    expect(fresh).toBe(old);
    expect(sessionSets(fresh)).toEqual([]);
    expect(await startingSets(id)).toEqual([[1, 1, 8, 0]]);
    expect(sessionFeedback(fresh)).toEqual([null]);
  });

  test("SD-17 R-PLAN-DELETE: a new plan may reuse the newest deleted id, and nothing of the old plan leaks", async () => {
    const old = await createPlan(planInput({ title: "Old", exercises: [ex("A", { tips: "t" }), ex("B")] }));
    await deletePlan(old);
    const fresh = await createPlan(planInput({ title: "New", exercises: [ex("C")] }));
    expect(fresh).toBe(old);
    expect(sql("SELECT e.name FROM WorkoutExercise we JOIN Exercise e ON e.id = we.exercise_id WHERE we.workout_id = ?", [fresh])).toEqual([{ name: "C" }]);
    expect(sql("SELECT id FROM Session WHERE workout_id = ?", [fresh])).toEqual([]);
  });

  test("SD-18 R-PLAN-DEFERRED: deleting a session of an active plan never hides or deletes a plan", async () => {
    const id = await createPlan(planInput());
    const session = await trackSession(id, { at: "2026-10-21T10:00:00.000Z" });
    await deleteSession(session);
    expect(hiddenOf(id)).toBe(0);
    expect((await getActivePlans()).map((card) => card.id)).toEqual([id]);
  });

  test("SD-19 SG-10 R-DB-EXERCISE: Exercise rows are never deleted, even when no plan uses them", async () => {
    const id = await createPlan(planInput({ exercises: [ex("Squat", { tips: "keep" })] }));
    await deletePlan(id);
    expect(sql("SELECT name, tips FROM Exercise")).toEqual([{ name: "Squat", tips: "keep" }]);
    const again = await createPlan(planInput({ exercises: [ex("Squat")] }));
    expect(sql("SELECT e.tips FROM WorkoutExercise we JOIN Exercise e ON e.id = we.exercise_id WHERE we.workout_id = ?", [again])).toEqual([{ tips: "keep" }]);
  });
});
