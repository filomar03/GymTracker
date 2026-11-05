import { transaction } from "@/db/client";
import {
  deleteRow,
  getPlanWithExercises,
  getRow,
  getSessionWithSets,
  insertRow,
  updateRow,
} from "@/db/repositories";

import { expectRejectedUnchanged, recordWrites, sql } from "../../test/db";
import { ex, planInput, trackSession } from "../../test/factories";

import { createPlan } from "@/services/workout";

describe("repositories", () => {
  test("DB-R01: insertRow inserts exactly the given columns and returns the id", async () => {
    const id = await insertRow("Exercise", { name: "A", tips: null, slider_step: 2.5 });
    expect(id).toBe(1);
    expect(sql("SELECT * FROM Exercise")).toEqual([{ id: 1, name: "A", tips: null, slider_step: 2.5 }]);
    const plan = await insertRow("WorkoutPlan", { title: "P", parent_id: null, hidden: 0 });
    expect(await getRow("WorkoutPlan", plan)).toEqual({ id: plan, title: "P", parent_id: null, hidden: 0 });
  });

  test("DB-R02: getRow returns null for a missing id", async () => {
    expect(await getRow("WorkoutPlan", 999)).toBeNull();
  });

  test("DB-R03 R-SESS-4: updateRow skips undefined fields, and an empty patch issues no SQL", async () => {
    const id = await insertRow("Exercise", { name: "A", tips: "t", slider_step: 0.5 });
    const log = recordWrites();
    await updateRow("Exercise", id, {});
    await updateRow("Exercise", id, { name: undefined, tips: undefined });
    expect(log.writes()).toEqual([]);
    await updateRow("Exercise", id, { name: undefined, tips: "new" });
    expect(log.writes()).toEqual([{ table: "Exercise", operation: "UPDATE", rowId: id, changed: ["tips"] }]);
    expect(await getRow("Exercise", id)).toEqual({ id, name: "A", tips: "new", slider_step: 0.5 });
  });

  test("DB-R04: updateRow writes NULL for a null value in a nullable column", async () => {
    const id = await insertRow("Exercise", { name: "A", tips: "t", slider_step: 0.5 });
    await updateRow("Exercise", id, { tips: null });
    expect((await getRow("Exercise", id))?.tips).toBeNull();
  });

  test("DB-R05: updateRow with null on a NOT NULL column throws, and everything in the transaction rolls back", async () => {
    const id = await insertRow("Exercise", { name: "A", tips: "t", slider_step: 0.5 });
    await expectRejectedUnchanged(() => updateRow("Exercise", id, { name: null as unknown as string }), /NOT NULL/);
    await expectRejectedUnchanged(
      () =>
        transaction(() => {
          updateRow("Exercise", id, { tips: "changed" });
          updateRow("Exercise", id, { name: null as unknown as string });
        }),
      /NOT NULL/,
    );
  });

  test("DB-R06 R-PLAN-DELETE: deleting a plan that a session references fails on the foreign key", async () => {
    const plan = await createPlan(planInput());
    await trackSession(plan, { at: "2026-10-21T10:00:00.000Z" });
    await expectRejectedUnchanged(() => sql("DELETE FROM WorkoutExercise WHERE workout_id = ?", [plan]), /FOREIGN KEY/);
    await expectRejectedUnchanged(() => deleteRow("WorkoutPlan", plan), /FOREIGN KEY/);
  });

  test("DB-R07: getPlanWithExercises returns position order with name and tips, null for a missing plan and [] for none", async () => {
    const plan = await createPlan(
      planInput({ exercises: [ex("First", { tips: "go" }), ex("Second"), ex("Third")] }),
    );
    // Inserted out of order on purpose, and the rows are rewritten to reverse them.
    sql("UPDATE WorkoutExercise SET position = position + 10 WHERE workout_id = ?", [plan]);
    sql("UPDATE WorkoutExercise SET position = 14 - position WHERE workout_id = ?", [plan]);
    const found = await getPlanWithExercises(plan);
    expect(found?.exercises.map((row) => [row.position, row.name, row.tips])).toEqual([
      [1, "Third", null],
      [2, "Second", null],
      [3, "First", "go"],
    ]);
    expect(await getPlanWithExercises(999)).toBeNull();
    const empty = await insertRow("WorkoutPlan", { title: "Empty", parent_id: null, hidden: 0 });
    expect((await getPlanWithExercises(empty))?.exercises).toEqual([]);
  });

  test("DB-R08 R-SES-START: getSessionWithSets returns plan order and set_idx order even when inserted out of order", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("First", { sets: 2 }), ex("Second", { sets: 2 })] }));
    const [first, second] = sql<{ id: number }>("SELECT id FROM WorkoutExercise ORDER BY position");
    const session = await insertRow("Session", {
      workout_id: plan,
      started_at: "2026-10-21T10:00:00.000Z",
      ended_at: "2026-10-21T11:00:00.000Z",
    });
    const laterRow = await insertRow("SessionExercise", { session_id: session, wk_ex_id: second.id, feedback: null });
    const earlierRow = await insertRow("SessionExercise", { session_id: session, wk_ex_id: first.id, feedback: null });
    for (const [row, idx] of [
      [laterRow, 2],
      [laterRow, 1],
      [earlierRow, 2],
      [earlierRow, 1],
    ]) {
      await insertRow("SessionSet", { sess_ex_id: row, set_idx: idx, reps: 8, weight: idx });
    }
    const found = await getSessionWithSets(session);
    expect(found?.exercises.map((e) => [e.name, e.sets.map((s) => s.set_idx)])).toEqual([
      ["First", [1, 2]],
      ["Second", [1, 2]],
    ]);
    expect(await getSessionWithSets(999)).toBeNull();
  });

  test("DB-R09: a table name outside the fixed union does not compile", async () => {
    const typeCheckOnly = () => {
      // @ts-expect-error table names are interpolated into SQL, so only the fixed union compiles.
      getRow("sqlite_schema", 1);
      // @ts-expect-error likewise for writes.
      insertRow("Nope", {});
      // @ts-expect-error likewise for updates.
      updateRow("Exercise; DROP TABLE Exercise", 1, {});
      // @ts-expect-error likewise for deletes.
      deleteRow("Other", 1);
    };
    expect(typeof typeCheckOnly).toBe("function");
  });
});
