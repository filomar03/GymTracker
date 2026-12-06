import { createPlan, getPlanDetail, modifyPlan, deletePlan } from "@/services/workout";

import { allowNaNBind, expectRejectedUnchanged, recordWrites, snapshotDb, sql } from "../../test/db";
import { createChain, ex, planInput, trackSession } from "../../test/factories";
import { getChainIds } from "@/services/chain";

const plan = (id: number) => sql<{ id: number; title: string; parent_id: number | null; hidden: number }>("SELECT * FROM WorkoutPlan WHERE id = ?", [id])[0];

const rows = (planId: number) =>
  sql<{ exercise_id: number; position: number; sets: number; reps: number; rest_secs: number }>(
    "SELECT exercise_id, position, sets, reps, rest_secs FROM WorkoutExercise WHERE workout_id = ? ORDER BY position",
    [planId],
  );

const BASE = () => planInput({ title: "Push", exercises: [ex("A", { tips: "a tips" }), ex("B")] });

describe("modifyPlan", () => {
  test("SM-01 R-PLAN-MODIFY: a title-only change keeps the id and writes only WorkoutPlan.title", async () => {
    const id = await createPlan(BASE());
    const log = recordWrites();
    expect(await modifyPlan(id, { ...BASE(), title: "Renamed" })).toBe(id);
    expect(log.writes()).toEqual([{ table: "WorkoutPlan", operation: "UPDATE", rowId: id, changed: ["title"] }]);
    expect(plan(id)).toMatchObject({ title: "Renamed", hidden: 0 });
  });

  test("SM-02 R-PLAN-MODIFY: a title differing only by surrounding whitespace writes nothing", async () => {
    const id = await createPlan(BASE());
    const log = recordWrites();
    expect(await modifyPlan(id, { ...BASE(), title: "  Push \n" })).toBe(id);
    expect(log.writes()).toEqual([]);
  });

  test("SM-03 R-PLAN-MODIFY R-DB-EXERCISE: a tips-only change keeps the id and updates the Exercise row, with no clone", async () => {
    const id = await createPlan(BASE());
    const log = recordWrites();
    const input = planInput({ title: "Push", exercises: [ex("A", { tips: "new tips" }), ex("B")] });
    expect(await modifyPlan(id, input)).toBe(id);
    expect(log.writes()).toEqual([{ table: "Exercise", operation: "UPDATE", rowId: 1, changed: ["tips"] }]);
    expect(sql("SELECT id FROM WorkoutPlan")).toEqual([{ id }]);
  });

  test("SM-04 R-PLAN-MODIFY: identical input writes nothing", async () => {
    const id = await createPlan(BASE());
    const log = recordWrites();
    expect(await modifyPlan(id, BASE())).toBe(id);
    expect(log.writes()).toEqual([]);
  });

  const LIST_CHANGES: [string, () => ReturnType<typeof ex>[]][] = [
    ["a reorder", () => [ex("B"), ex("A")]],
    ["changed sets", () => [ex("A", { sets: 4 }), ex("B")]],
    ["changed reps", () => [ex("A", { reps: 12 }), ex("B")]],
    ["changed rest", () => [ex("A", { restSecs: 30 }), ex("B")]],
    ["an added exercise", () => [ex("A"), ex("B"), ex("C")]],
    ["a removed exercise", () => [ex("A")]],
    ["a rename", () => [ex("A2"), ex("B")]],
  ];

  test.each(LIST_CHANGES)("SM-05 R-PLAN-MODIFY: %s clones, keeping the original and its sessions unchanged", async (_name, exercises) => {
    const id = await createPlan(BASE());
    const session = await trackSession(id, { at: "2026-10-21T10:00:00.000Z", sets: [[50]] });
    const before = snapshotDb();
    const clone = await modifyPlan(id, { title: "Push", exercises: exercises() });

    expect(clone).not.toBe(id);
    expect(plan(clone)).toEqual({ id: clone, title: "Push", parent_id: id, hidden: 0 });
    expect(plan(id)).toEqual({ id, title: "Push", parent_id: null, hidden: 1 });

    const after = snapshotDb();
    expect(after.WorkoutExercise.filter((row) => row.workout_id === id)).toEqual(before.WorkoutExercise);
    expect(after.Session).toEqual(before.Session);
    expect(after.SessionExercise).toEqual(before.SessionExercise);
    expect(after.SessionSet).toEqual(before.SessionSet);
    expect(after.Session[0].id).toBe(session);
  });

  test("SM-06 R-PLAN-MODIFY R-DB-EXERCISE: clone exercises keep their exercise_id by name, and a new name gets a new id", async () => {
    const id = await createPlan(BASE());
    const original = rows(id);
    const clone = await modifyPlan(id, { title: "Push", exercises: [ex("B"), ex("New"), ex("A")] });
    const cloned = rows(clone);
    expect(cloned[0].exercise_id).toBe(original[1].exercise_id);
    expect(cloned[2].exercise_id).toBe(original[0].exercise_id);
    expect(original.map((row) => row.exercise_id)).not.toContain(cloned[1].exercise_id);
  });

  test("SM-07 R-PLAN-MODIFY: undefined keeps the stored tips, and null or an empty string clears them", async () => {
    const id = await createPlan(BASE());
    const tips = () => sql("SELECT tips FROM Exercise WHERE name = 'A'");

    await modifyPlan(id, planInput({ title: "Push", exercises: [ex("A"), ex("B")] }));
    expect(tips()).toEqual([{ tips: "a tips" }]);

    await modifyPlan(id, planInput({ title: "Push", exercises: [ex("A", { tips: null }), ex("B")] }));
    expect(tips()).toEqual([{ tips: null }]);

    await modifyPlan(id, planInput({ title: "Push", exercises: [ex("A", { tips: "again" }), ex("B")] }));
    expect(tips()).toEqual([{ tips: "again" }]);

    await modifyPlan(id, planInput({ title: "Push", exercises: [ex("A", { tips: "" }), ex("B")] }));
    expect(tips()).toEqual([{ tips: null }]);
  });

  test("SM-08 R-PLAN-MODIFY: modifying a hidden plan is rejected unchanged", async () => {
    const id = await createPlan(BASE());
    await trackSession(id, { at: "2026-10-21T10:00:00.000Z" });
    await deletePlan(id);
    await expectRejectedUnchanged(
      () => modifyPlan(id, BASE()),
      `Plan ${id} cannot be modified: only the active tail of a chain can be modified`,
    );
  });

  test("SM-08 R-PLAN-MODIFY: modifying a plan with a child is rejected unchanged", async () => {
    const [root] = await createChain(2);
    await expectRejectedUnchanged(
      () => modifyPlan(root, BASE()),
      `Plan ${root} cannot be modified: only the active tail of a chain can be modified`,
    );
  });

  test("SM-08 R-PLAN-MODIFY: modifying a missing plan is rejected unchanged", async () => {
    await expectRejectedUnchanged(() => modifyPlan(999, BASE()), "Plan 999 cannot be modified: it does not exist");
  });

  test("SM-08 SG-11 R-PLAN-MODIFY: modifying a NaN id is rejected unchanged", async () => {
    allowNaNBind();
    await expectRejectedUnchanged(() => modifyPlan(NaN, BASE()), "Plan NaN cannot be modified: it does not exist");
  });

  test("SM-09 R-PLAN-MODIFY: four successive edits build a 5-version chain whose tail is the only active plan", async () => {
    const ids = [await createPlan(BASE())];
    for (let edit = 1; edit <= 4; edit++) {
      ids.push(await modifyPlan(ids[edit - 1], { title: `v${edit}`, exercises: [ex("A", { reps: 8 + edit })] }));
    }
    expect(await getChainIds(ids[2])).toEqual(ids);
    expect(sql("SELECT id FROM WorkoutPlan WHERE hidden = 0")).toEqual([{ id: ids[4] }]);
    expect(new Set(ids).size).toBe(5);
  });

  test("SM-10 R-PLAN-MODIFY R-DB-EXERCISE: a list change with a tips change clones and updates the shared tips, on the archived version too", async () => {
    const id = await createPlan(BASE());
    const clone = await modifyPlan(id, { title: "Push", exercises: [ex("A", { tips: "shared", reps: 12 }), ex("B")] });
    expect(clone).not.toBe(id);
    expect((await getPlanDetail(id))?.exercises[0].tips).toBe("shared");
    expect((await getPlanDetail(clone))?.exercises[0].tips).toBe("shared");
  });

  test("SM-11 R-PLAN-VALIDATE R-LAYER-2: an empty list on modify is rejected, and the plan keeps its exercises with no clone", async () => {
    const id = await createPlan(BASE());
    await expectRejectedUnchanged(() => modifyPlan(id, { title: "Push", exercises: [] }), "A plan needs at least one exercise");
    expect(plan(id).hidden).toBe(0);
    expect(rows(id)).toHaveLength(2);
    expect(sql("SELECT id FROM WorkoutPlan")).toEqual([{ id }]);
  });

  test("SM-12 R-PLAN-VALIDATE: a failed validation on modify leaves the original active and creates no clone", async () => {
    const id = await createPlan(BASE());
    await expectRejectedUnchanged(
      () => modifyPlan(id, { title: "Push", exercises: [ex("A", { sets: 0 })] }),
      "Exercise 1 (A) needs at least 1 set",
    );
    await expectRejectedUnchanged(() => modifyPlan(id, { ...BASE(), title: " " }), "A plan needs a title");
    expect(plan(id).hidden).toBe(0);
    expect(sql("SELECT id FROM WorkoutPlan")).toEqual([{ id }]);
  });

  test("SM-13 R-PLAN-MODIFY R-DB-EXERCISE R-DB-SLIDER-STEP: a slider-step-only change keeps the version and updates the shared row for every plan", async () => {
    const id = await createPlan(BASE());
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("A")] }));
    const log = recordWrites();
    const input = planInput({ title: "Push", exercises: [ex("A", { tips: "a tips", sliderStep: 2.5 }), ex("B")] });
    expect(await modifyPlan(id, input)).toBe(id);
    expect(log.writes()).toEqual([{ table: "Exercise", operation: "UPDATE", rowId: 1, changed: ["slider_step"] }]);
    expect(plan(id).hidden).toBe(0);
    expect(sql("SELECT id FROM WorkoutPlan ORDER BY id")).toEqual([{ id }, { id: other }]);
    expect((await getPlanDetail(other))?.exercises[0].sliderStep).toBe(2.5);
  });

  test.each([0, -1, NaN])("SM-14 R-PLAN-VALIDATE: a slider step of %p is rejected on modify and nothing changes", async (sliderStep) => {
    const id = await createPlan(BASE());
    await expectRejectedUnchanged(
      () => modifyPlan(id, planInput({ title: "Push", exercises: [ex("A", { tips: "a tips", sliderStep }), ex("B")] })),
      "Exercise 1 (A) needs a slider step greater than 0",
    );
    expect(plan(id).hidden).toBe(0);
  });

  test("SM-15 R-PLAN-MODIFY R-DB-RIR: a RIR-only change clones; the original keeps its RIR and its session", async () => {
    const id = await createPlan(BASE());
    const session = await trackSession(id, { at: "2026-10-21T10:00:00.000Z" });
    const clone = await modifyPlan(id, planInput({ title: "Push", exercises: [ex("A", { tips: "a tips", rir: 1 }), ex("B")] }));
    expect(clone).not.toBe(id);
    expect(plan(id).hidden).toBe(1);
    expect(plan(clone)).toMatchObject({ parent_id: id, hidden: 0 });
    expect((await getPlanDetail(id))?.exercises.map((exercise) => exercise.rir)).toEqual([2, 2]);
    expect((await getPlanDetail(clone))?.exercises.map((exercise) => exercise.rir)).toEqual([1, 2]);
    expect(sql("SELECT workout_id FROM Session WHERE id = ?", [session])).toEqual([{ workout_id: id }]);
    // The same RIR saved again is no change: no clone.
    expect(await modifyPlan(clone, planInput({ title: "Push", exercises: [ex("A", { tips: "a tips", rir: 1 }), ex("B")] }))).toBe(clone);
  });

  test.each([-1, 6, 1.5, NaN])("SM-16 R-PLAN-VALIDATE R-DB-RIR: a RIR of %p is rejected on modify and nothing changes", async (rir) => {
    const id = await createPlan(BASE());
    await expectRejectedUnchanged(
      () => modifyPlan(id, planInput({ title: "Push", exercises: [ex("A", { tips: "a tips", rir }), ex("B")] })),
      "Exercise 1 (A) needs a RIR from 0 to 5",
    );
    expect(plan(id).hidden).toBe(0);
  });
});
