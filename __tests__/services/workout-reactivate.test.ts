/**
 * The only file for R-PLAN-REACTIVATE service tests (design D13): a planned
 * simplification of reactivation will rewrite them together.
 */
import { lastWeightForSet } from "@/services/tracking";
import { createPlan, deletePlan, getPlanDetail, modifyPlan, reactivatePlan } from "@/services/workout";

import { allowNaNBind, expectRejectedUnchanged, recordWrites, sql } from "../../test/db";
import { createChain, ex, exerciseId, planInput, startingSets, trackSession } from "../../test/factories";
import { allowInconsistentDb, assertDbConsistent } from "../../test/invariants";
import { getChainIds } from "@/services/chain";

const hiddenOf = (id: number) => sql<{ hidden: number }>("SELECT hidden FROM WorkoutPlan WHERE id = ?", [id])[0].hidden;

describe("reactivatePlan", () => {
  test("SR-01 R-PLAN-REACTIVATE: an archived tail with no child is un-hidden in place: same id, sessions kept, only hidden written", async () => {
    const id = await createPlan(planInput());
    await trackSession(id, { at: "2026-10-21T10:00:00.000Z" });
    await deletePlan(id);
    expect(hiddenOf(id)).toBe(1);
    const log = recordWrites();
    expect(await reactivatePlan(id)).toBe(id);
    expect(log.writes()).toEqual([{ table: "WorkoutPlan", operation: "UPDATE", rowId: id, changed: ["hidden"] }]);
    expect(hiddenOf(id)).toBe(0);
    expect(sql("SELECT id FROM Session WHERE workout_id = ?", [id])).toHaveLength(1);
  });

  test("SR-02 R-PLAN-REACTIVATE R-DB-RIR: an archived plan with a child is cloned as the child of the current tail, RIR targets included", async () => {
    const [p, middle, t] = await createChain(3, planInput({ exercises: [ex("A", { sets: 2, reps: 5, restSecs: 30, rir: 4 }), ex("B", { rir: 0 })] }));
    const clone = await reactivatePlan(p);
    expect(clone).not.toBe(t);
    expect(sql("SELECT id, title, parent_id, hidden FROM WorkoutPlan WHERE id = ?", [clone])).toEqual([
      { id: clone, title: "Push", parent_id: t, hidden: 0 },
    ]);
    expect(hiddenOf(t)).toBe(1);
    expect(hiddenOf(p)).toBe(1);
    expect(hiddenOf(middle)).toBe(1);
    const shape = (id: number) =>
      sql("SELECT exercise_id, position, sets, reps, rest_secs, rir FROM WorkoutExercise WHERE workout_id = ? ORDER BY position", [id]);
    expect(shape(clone)).toEqual(shape(p));
    expect(shape(clone).map((row) => (row as { rir: number }).rir)).toEqual([4, 0]);
  });

  test("SR-03 R-PLAN-REACTIVATE: a tail already archived by a delete stays hidden", async () => {
    const [p, t] = await createChain(2);
    await trackSession(t, { at: "2026-10-21T10:00:00.000Z" });
    await deletePlan(t);
    const log = recordWrites();
    const clone = await reactivatePlan(p);
    expect(hiddenOf(t)).toBe(1);
    expect(log.writes().filter((write) => write.table === "WorkoutPlan" && write.rowId === t)).toEqual([]);
    expect(hiddenOf(clone)).toBe(0);
    expect(sql("SELECT parent_id FROM WorkoutPlan WHERE id = ?", [clone])).toEqual([{ parent_id: t }]);
  });

  test("SR-04 R-PLAN-REACTIVATE R-INV-1 R-INV-2: reactivating the root of a 3-version chain, then again from the new chain", async () => {
    const [root, middle, tail] = await createChain(3);
    const first = await reactivatePlan(root);
    assertDbConsistent();
    expect(await getChainIds(root)).toEqual([root, middle, tail, first]);

    const second = await reactivatePlan(middle);
    assertDbConsistent();
    expect(await getChainIds(first)).toEqual([root, middle, tail, first, second]);
    expect(sql("SELECT id FROM WorkoutPlan WHERE hidden = 0")).toEqual([{ id: second }]);
  });

  test("SR-05 R-PLAN-REACTIVATE: an active plan is rejected unchanged", async () => {
    const id = await createPlan(planInput());
    await expectRejectedUnchanged(() => reactivatePlan(id), `Plan ${id} cannot be reactivated: it is not archived`);
  });

  test("SR-05 R-PLAN-REACTIVATE: a missing plan is rejected unchanged", async () => {
    await expectRejectedUnchanged(() => reactivatePlan(999), "Plan 999 cannot be reactivated: it does not exist");
  });

  test("SR-05 SG-11 R-PLAN-REACTIVATE: a NaN id is rejected unchanged", async () => {
    allowNaNBind();
    await expectRejectedUnchanged(() => reactivatePlan(NaN), "Plan NaN cannot be reactivated: it does not exist");
  });

  function corruptCycle() {
    allowInconsistentDb("chain-acyclic");
    sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (1, 'a', NULL, 1), (2, 'b', 1, 1)");
    sql("UPDATE WorkoutPlan SET parent_id = 2 WHERE id = 1");
  }

  test("SR-06 R-PLAN-REACTIVATE: on a corrupt cycle the call is rejected and changes nothing", async () => {
    corruptCycle();
    await expectRejectedUnchanged(() => reactivatePlan(1));
  });

  test.failing("SR-06 KB-15 R-PLAN-REACTIVATE: on a corrupt cycle the call fails with 'chain is corrupt', binding nothing undefined", async () => {
    corruptCycle();
    await expectRejectedUnchanged(() => reactivatePlan(1), /its chain is corrupt/);
  });

  test("SR-07 R-PLAN-REACTIVATE R-DB-EXERCISE: the reactivated clone shows the current shared tips, not those at P's time", async () => {
    const [p, t] = await createChain(2, planInput({ exercises: [ex("A", { tips: "old" })] }));
    await modifyPlan(t, planInput({ exercises: [ex("A", { reps: 9, tips: "new" })] }));
    const clone = await reactivatePlan(p);
    expect((await getPlanDetail(clone))?.exercises[0].tips).toBe("new");
  });

  test("SR-08 R-PLAN-REACTIVATE R-SES-SEED: the clone's first session seeds from the whole chain, P's sessions and T's included", async () => {
    const p = await createPlan(planInput({ exercises: [ex("A", { sets: 3 })] }));
    await trackSession(p, { at: "2026-10-21T10:00:00.000Z", sets: [[10, 20, 30]] });
    const t = await modifyPlan(p, planInput({ exercises: [ex("A", { sets: 2 })] }));
    await trackSession(t, { at: "2026-10-22T10:00:00.000Z", sets: [[40, 50]] });

    const clone = await reactivatePlan(p);
    expect(await lastWeightForSet(clone, exerciseId("A"), 3)).toBe(30);
    expect((await startingSets(clone)).map(([, , , weight]) => weight)).toEqual([40, 50, 30]);
  });
});
