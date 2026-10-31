import { getPlanDetail, createPlan } from "@/services/workout";
import { startSession } from "@/services/tracking";

import { expectRejectedUnchanged, snapshotDb, sql } from "../../test/db";
import { ex, planInput } from "../../test/factories";
import type { ExerciseBlock } from "@/services/types";

const plans = () => sql("SELECT * FROM WorkoutPlan ORDER BY id");

/** Name, sets, reps and rest of a plan's exercises, in position order. */
const exercisesOf = (planId: number) =>
  sql<{ position: number; name: string; tips: string | null; sets: number; reps: number; rest_secs: number }>(
    `SELECT we.position, e.name, e.tips, we.sets, we.reps, we.rest_secs
     FROM WorkoutExercise we JOIN Exercise e ON e.id = we.exercise_id
     WHERE we.workout_id = ? ORDER BY we.position`,
    [planId],
  );

describe("createPlan", () => {
  test("SV-01 R-PLAN-CREATE: a created plan is an active root with exercises at positions 1..n in the given order", async () => {
    const id = await createPlan(planInput({ title: "Push", exercises: [ex("C"), ex("A"), ex("B", { sets: 1, reps: 2, restSecs: 3 })] }));
    expect(plans()).toEqual([{ id, title: "Push", parent_id: null, hidden: 0 }]);
    expect(exercisesOf(id)).toEqual([
      { position: 1, name: "C", tips: null, sets: 3, reps: 8, rest_secs: 90 },
      { position: 2, name: "A", tips: null, sets: 3, reps: 8, rest_secs: 90 },
      { position: 3, name: "B", tips: null, sets: 1, reps: 2, rest_secs: 3 },
    ]);
  });

  test("SV-02 R-PLAN-VALIDATE: title and names are trimmed of spaces, tabs, newlines and NBSP", async () => {
    const id = await createPlan(planInput({ title: " \t\n Push \n ", exercises: [ex(" \t Bench\n ")] }));
    expect(plans()).toMatchObject([{ title: "Push" }]);
    expect(exercisesOf(id)[0].name).toBe("Bench");
  });

  test("SV-03 R-DB-EXERCISE: blank tips are stored as NULL, and other tips verbatim, surrounding spaces included", async () => {
    const id = await createPlan(
      planInput({
        exercises: [
          ex("Empty", { tips: "" }),
          ex("Spaces", { tips: "  \n\t" }),
          ex("Null", { tips: null }),
          ex("Missing"),
          ex("Text", { tips: "  keep me  " }),
        ],
      }),
    );
    expect(exercisesOf(id).map((row) => row.tips)).toEqual([null, null, null, null, "  keep me  "]);
  });

  test.each(["", "  ", "\n\t"])("SV-04 R-PLAN-VALIDATE: the blank title %j is rejected with its exact message", async (title) => {
    await expectRejectedUnchanged(() => createPlan(planInput({ title })), "A plan needs a title");
  });

  test.failing("SV-05 KB-1 R-PLAN-VALIDATE: an empty exercise list is rejected on create", async () => {
    await expectRejectedUnchanged(() => createPlan(planInput({ exercises: [] })));
  });

  test("SV-06 R-PLAN-VALIDATE: a blank name is rejected, and the message names the 1-based exercise", async () => {
    await expectRejectedUnchanged(
      () => createPlan(planInput({ exercises: [ex("Fine"), ex("  ")] })),
      "Exercise 2 needs a name",
    );
  });

  const NOT_POSITIVE = [0, -1, 1.5, NaN, Infinity, -Infinity, null, "3"] as unknown as number[];

  test.each(NOT_POSITIVE)("SV-07 R-PLAN-VALIDATE: sets of %p are rejected", async (sets) => {
    await expectRejectedUnchanged(
      () => createPlan(planInput({ exercises: [ex("A", { sets })] })),
      "Exercise 1 (A) needs at least 1 set",
    );
  });

  test.each(NOT_POSITIVE)("SV-07 R-PLAN-VALIDATE: reps of %p are rejected", async (reps) => {
    await expectRejectedUnchanged(
      () => createPlan(planInput({ exercises: [ex("A", { reps })] })),
      "Exercise 1 (A) needs at least 1 rep",
    );
  });

  test.each([-1, 1.5, NaN, Infinity])("SV-08 R-PLAN-VALIDATE: rest of %p is rejected", async (restSecs) => {
    await expectRejectedUnchanged(
      () => createPlan(planInput({ exercises: [ex("A", { restSecs })] })),
      "Exercise 1 (A) needs a rest time of 0 seconds or more",
    );
  });

  test("SV-08 R-PLAN-VALIDATE: rest of 0 is accepted and -0 is stored as 0", async () => {
    const id = await createPlan(planInput({ exercises: [ex("A", { restSecs: 0 }), ex("B", { restSecs: -0 })] }));
    const [first, second] = exercisesOf(id);
    expect(first.rest_secs).toBe(0);
    expect(second.rest_secs).toBe(0);
  });

  test("SV-09 R-PLAN-VALIDATE: with several invalid exercises, the first one is reported", async () => {
    await expectRejectedUnchanged(
      () => createPlan(planInput({ exercises: [ex("A"), ex("B", { sets: 0 }), ex("  "), ex("D", { reps: 0 })] })),
      "Exercise 2 (B) needs at least 1 set",
    );
  });

  test("SV-10 R-PLAN-VALIDATE: an input invalid at exercise 3 of 5 writes nothing, not even Exercise rows", async () => {
    const before = snapshotDb();
    await expectRejectedUnchanged(() =>
      createPlan(planInput({ exercises: [ex("A"), ex("B"), ex("C", { reps: -1 }), ex("D"), ex("E")] })),
    );
    expect(snapshotDb().Exercise).toEqual(before.Exercise);
    expect(sql("SELECT * FROM Exercise")).toEqual([]);
  });

  test("SV-11 SG-7: sets of 1000 are accepted, and starting the plan creates 1000 set rows", async () => {
    const id = await createPlan(planInput({ exercises: [ex("A", { sets: 1000 })] }));
    await startSession(id);
    expect(sql<{ n: number }>("SELECT COUNT(*) AS n FROM SessionSet")[0].n).toBe(1000);
  });

  test("SV-12 SG-8: a name of only a zero-width space is accepted", async () => {
    const id = await createPlan(planInput({ exercises: [ex("​")] }));
    expect(exercisesOf(id)[0].name).toBe("​");
  });

  test("SV-13 R-DB-EXERCISE: an existing Exercise row is reused by exact trimmed name, and a new name inserts a row", async () => {
    await createPlan(planInput({ title: "One", exercises: [ex("Squat")] }));
    const second = await createPlan(planInput({ title: "Two", exercises: [ex("  Squat "), ex("Lunge")] }));
    expect(sql("SELECT id, name FROM Exercise ORDER BY id")).toEqual([
      { id: 1, name: "Squat" },
      { id: 2, name: "Lunge" },
    ]);
    expect(exercisesOf(second).map((row) => row.name)).toEqual(["Squat", "Lunge"]);
  });

  test("SV-14 SG-3 R-DB-EXERCISE: the same new name twice gives one row used by both positions, and the second block's tips win", async () => {
    const id = await createPlan(
      planInput({ exercises: [ex("Squat", { tips: "first" }), ex("Squat", { tips: "second" })] }),
    );
    expect(sql("SELECT name, tips FROM Exercise")).toEqual([{ name: "Squat", tips: "second" }]);
    expect(sql("SELECT DISTINCT exercise_id FROM WorkoutExercise WHERE workout_id = ?", [id])).toHaveLength(1);
    expect(exercisesOf(id).map((row) => row.position)).toEqual([1, 2]);
  });

  test("SV-15 R-PLAN-CREATE: two plans with the same title are two independent chains", async () => {
    const a = await createPlan(planInput({ title: "Same" }));
    const b = await createPlan(planInput({ title: "Same" }));
    expect(a).not.toBe(b);
    expect(plans()).toEqual([
      { id: a, title: "Same", parent_id: null, hidden: 0 },
      { id: b, title: "Same", parent_id: null, hidden: 0 },
    ]);
  });

  test.each([
    ["a 1000-character title", "x".repeat(1000)],
    ["emoji", "🏋️‍♀️ Leg day 💪"],
    ["right-to-left text", "تمرين الصدر"],
    ["an SQL-like string", "'); DROP TABLE WorkoutPlan;--"],
  ])("SV-16 R-PLAN-CREATE: %s round-trips exactly, with every table intact", async (_name, text) => {
    const blocks: ExerciseBlock[] = [ex(text, { tips: text })];
    const id = await createPlan(planInput({ title: text, exercises: blocks }));
    const detail = await getPlanDetail(id);
    expect(detail?.title).toBe(text);
    expect(detail?.exercises[0]).toMatchObject({ name: text, tips: text });
    expect(Object.keys(snapshotDb())).toHaveLength(6);
  });
});
