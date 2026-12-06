import { getPlanDetail, createPlan } from "@/services/workout";
import { completeSession, startSession } from "@/services/tracking";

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

  test("SV-05 R-PLAN-VALIDATE R-LAYER-2: an empty exercise list is rejected on create, writing nothing", async () => {
    await expectRejectedUnchanged(() => createPlan(planInput({ exercises: [] })), "A plan needs at least one exercise");
    expect(sql("SELECT COUNT(*) AS n FROM WorkoutPlan")).toEqual([{ n: 0 }]);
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

  test("SV-11 SG-7: sets of 1000 are accepted, and completing a session of the plan creates 1000 set rows", async () => {
    const id = await createPlan(planInput({ exercises: [ex("A", { sets: 1000 })] }));
    await completeSession(await startSession(id));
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

  test("SV-17 R-PLAN-CREATE R-DB-EXERCISE R-DB-SLIDER-STEP: the slider step is stored on the Exercise row and reported by the plan detail", async () => {
    const id = await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 }), ex("Curl")] }));
    expect(sql("SELECT name, slider_step FROM Exercise ORDER BY id")).toEqual([
      { name: "Squat", slider_step: 2.5 },
      { name: "Curl", slider_step: 0.5 },
    ]);
    expect((await getPlanDetail(id))?.exercises.map((block) => block.sliderStep)).toEqual([2.5, 0.5]);
  });

  test.each([0, -1, NaN, Infinity, null, "1"])(
    "SV-18 R-PLAN-VALIDATE: a slider step of %p is rejected on create, naming the exercise",
    async (sliderStep) => {
      await expectRejectedUnchanged(
        () => createPlan(planInput({ exercises: [ex("A"), ex("B", { sliderStep: sliderStep as number })] })),
        "Exercise 2 (B) needs a slider step greater than 0",
      );
    },
  );

  test("SV-19 R-DB-EXERCISE R-DB-SLIDER-STEP: creating a plan with an existing exercise writes its new slider step to the shared row", async () => {
    const first = await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    const second = await createPlan(planInput({ title: "Legs", exercises: [ex("Squat", { sliderStep: 5 })] }));
    expect(sql("SELECT name, slider_step FROM Exercise")).toEqual([{ name: "Squat", slider_step: 5 }]);
    expect((await getPlanDetail(first))?.exercises[0].sliderStep).toBe(5);
    expect((await getPlanDetail(second))?.exercises[0].sliderStep).toBe(5);
  });

  test("SV-20 R-DB-RIR R-PLAN-CREATE: each plan exercise stores its RIR target and reports it, 0 and 5 included", async () => {
    const id = await createPlan(planInput({ exercises: [ex("A", { rir: 0 }), ex("B", { rir: 5 }), ex("C", { rir: 1 })] }));
    expect(sql("SELECT position, rir FROM WorkoutExercise WHERE workout_id = ? ORDER BY position", [id])).toEqual([
      { position: 1, rir: 0 },
      { position: 2, rir: 5 },
      { position: 3, rir: 1 },
    ]);
    expect((await getPlanDetail(id))?.exercises.map((exercise) => exercise.rir)).toEqual([0, 5, 1]);
  });

  test.each([-1, 6, 1.5, NaN, Infinity, null, undefined, "2"])(
    "SV-21 R-PLAN-VALIDATE R-DB-RIR: a RIR of %p is rejected on create, naming the exercise, and nothing is written",
    async (rir) => {
      await expectRejectedUnchanged(
        () => createPlan(planInput({ exercises: [ex("A"), ex("B", { rir: rir as number })] })),
        "Exercise 2 (B) needs a RIR from 0 to 5",
      );
    },
  );

  test("SV-22 R-DB-RIR R-DB-EXERCISE: two plans sharing an exercise keep their own RIR target", async () => {
    const a = await createPlan(planInput({ title: "A", exercises: [ex("Squat", { rir: 1 })] }));
    const b = await createPlan(planInput({ title: "B", exercises: [ex("Squat", { rir: 3 })] }));
    expect(sql("SELECT COUNT(*) AS n FROM Exercise")).toEqual([{ n: 1 }]);
    expect((await getPlanDetail(a))?.exercises[0].rir).toBe(1);
    expect((await getPlanDetail(b))?.exercises[0].rir).toBe(3);
  });
});
