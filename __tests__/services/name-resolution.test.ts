import { getTrackingState, lastWeightForSet } from "@/services/tracking";
import { createPlan, getExerciseSliderStep, getPlanDetail, modifyPlan } from "@/services/workout";

import { recordWrites, sql } from "../../test/db";
import { ex, exerciseId, planInput, startingSets, trackSession } from "../../test/factories";

const exerciseRows = () => sql<{ id: number; name: string; tips: string | null }>("SELECT * FROM Exercise ORDER BY id");

const exerciseIds = (planId: number) =>
  sql<{ exercise_id: number }>("SELECT exercise_id FROM WorkoutExercise WHERE workout_id = ? ORDER BY position", [planId]).map(
    (row) => row.exercise_id,
  );

describe("exercise names resolve to identities", () => {
  test("SN-01 SG-2 R-DB-EXERCISE: Squat to squat is a rename: it clones, creates a new row and seeds restart", async () => {
    const id = await createPlan(planInput({ exercises: [ex("Squat", { sets: 1 })] }));
    await trackSession(id, { at: "2026-10-21T10:00:00.000Z", sets: [[100]] });
    const clone = await modifyPlan(id, planInput({ exercises: [ex("squat", { sets: 1 })] }));
    expect(clone).not.toBe(id);
    expect(exerciseRows().map((row) => row.name)).toEqual(["Squat", "squat"]);
    expect(await startingSets(clone)).toEqual([[1, 1, 8, 0]]);
  });

  test("SN-02 R-PLAN-MODIFY: ' Squat ' is the same exercise as Squat: no clone", async () => {
    const id = await createPlan(planInput({ exercises: [ex("Squat")] }));
    const log = recordWrites();
    expect(await modifyPlan(id, planInput({ exercises: [ex(" Squat ")] }))).toBe(id);
    expect(log.writes()).toEqual([]);
  });

  test("SN-03 SG-2 R-DB-EXERCISE: 'Bench  press' with two spaces is a different exercise from 'Bench press'", async () => {
    const id = await createPlan(planInput({ exercises: [ex("Bench press")] }));
    const clone = await modifyPlan(id, planInput({ exercises: [ex("Bench  press")] }));
    expect(clone).not.toBe(id);
    expect(exerciseRows().map((row) => row.name)).toEqual(["Bench press", "Bench  press"]);
  });

  test("SN-04 SG-2 R-DB-EXERCISE: Développé in NFC and in NFD are different exercises", async () => {
    const nfc = "Développé".normalize("NFC");
    const nfd = "Développé".normalize("NFD");
    expect(nfc).not.toBe(nfd);
    const id = await createPlan(planInput({ exercises: [ex(nfc)] }));
    const clone = await modifyPlan(id, planInput({ exercises: [ex(nfd)] }));
    expect(clone).not.toBe(id);
    expect(exerciseRows()).toHaveLength(2);
  });

  test("SN-05 R-DB-EXERCISE R-SES-SEED: renaming back reuses the old row, and the chain's older history and seeds return", async () => {
    const v1 = await createPlan(planInput({ exercises: [ex("Squat", { sets: 1 })] }));
    await trackSession(v1, { at: "2026-10-21T10:00:00.000Z", sets: [[100]] });
    const squat = exerciseId("Squat");
    const v2 = await modifyPlan(v1, planInput({ exercises: [ex("Squats", { sets: 1 })] }));
    await trackSession(v2, { at: "2026-10-22T10:00:00.000Z", sets: [[120]] });
    const v3 = await modifyPlan(v2, planInput({ exercises: [ex("Squat", { sets: 1 })] }));
    expect(exerciseIds(v3)).toEqual([squat]);
    expect(await lastWeightForSet(v3, squat, 1)).toBe(100);
    expect(await startingSets(v3)).toEqual([[1, 1, 8, 100]]);
  });

  test("SN-06 R-DB-EXERCISE R-SES-HISTORY: renaming to a name of another chain reuses its row and tips, but history starts empty", async () => {
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("Lunge", { sets: 1, tips: "other tips" })] }));
    await trackSession(other, { at: "2026-10-21T10:00:00.000Z", sets: [[40]] });
    const lunge = exerciseId("Lunge");
    const mine = await createPlan(planInput({ title: "Mine", exercises: [ex("Squat", { sets: 1 })] }));
    const clone = await modifyPlan(mine, planInput({ title: "Mine", exercises: [ex("Lunge", { sets: 1 })] }));
    expect(exerciseIds(clone)).toEqual([lunge]);
    expect((await getPlanDetail(clone))?.exercises[0].tips).toBe("other tips");
    expect(await lastWeightForSet(clone, lunge, 1)).toBeNull();
    expect((await getTrackingState(clone))?.exercises[0].sets[0].hasHistory).toBe(false);
  });

  test("SN-07 R-DB-EXERCISE: adding an exercise with tips that exists in chain B overwrites B's tips", async () => {
    const b = await createPlan(planInput({ title: "B", exercises: [ex("Squat", { tips: "b tips" })] }));
    await createPlan(planInput({ title: "A", exercises: [ex("Squat", { tips: "a tips" })] }));
    expect((await getPlanDetail(b))?.exercises[0].tips).toBe("a tips");
  });

  test("SN-08 R-DB-EXERCISE: a tips edit in chain A shows in chain B's view and tracking", async () => {
    const a = await createPlan(planInput({ title: "A", exercises: [ex("Squat")] }));
    const b = await createPlan(planInput({ title: "B", exercises: [ex("Squat")] }));
    await modifyPlan(a, planInput({ title: "A", exercises: [ex("Squat", { tips: "new" })] }));
    expect((await getPlanDetail(b))?.exercises[0].tips).toBe("new");
    expect((await getTrackingState(b))?.exercises[0].tips).toBe("new");
  });

  test("SN-09 R-DB-EXERCISE: when two rows share a name, the one with the lowest id is used", async () => {
    sql("INSERT INTO Exercise (id, name) VALUES (5, 'Same'), (9, 'Same')");
    const id = await createPlan(planInput({ exercises: [ex("Same")] }));
    expect(exerciseIds(id)).toEqual([5]);
  });

  test("SN-10 R-DB-EXERCISE: the plan's own row wins over another row with the same name and a lower id", async () => {
    sql("INSERT INTO Exercise (id, name) VALUES (1, 'Temporary')");
    const id = await createPlan(planInput({ exercises: [ex("Same")] }));
    const own = exerciseId("Same");
    expect(own).toBe(2);
    sql("UPDATE Exercise SET name = 'Same' WHERE id = 1");

    const clone = await modifyPlan(id, planInput({ exercises: [ex("Same", { reps: 12, tips: "mine" })] }));
    expect(exerciseIds(clone)).toEqual([own]);
    expect(sql("SELECT id, tips FROM Exercise ORDER BY id")).toEqual([
      { id: 1, tips: null },
      { id: 2, tips: "mine" },
    ]);
  });

  test("SN-11 SG-3 R-DB-EXERCISE: the same name twice with different tips through modify gives one row, and the last tips win", async () => {
    const id = await createPlan(planInput({ exercises: [ex("Squat")] }));
    const clone = await modifyPlan(
      id,
      planInput({ exercises: [ex("Squat", { tips: "first" }), ex("Squat", { tips: "last" })] }),
    );
    expect(exerciseRows()).toEqual([{ id: 1, name: "Squat", tips: "last", slider_step: 0.5 }]);
    expect(exerciseIds(clone)).toEqual([1, 1]);
  });

  test("SN-12 R-DB-EXERCISE: names containing %, _ or ' match literally", async () => {
    await createPlan(planInput({ title: "Base", exercises: [ex("Abc"), ex("Bat"), ex("O'Neil press")] }));
    await createPlan(planInput({ title: "Wild", exercises: [ex("A%"), ex("B_t"), ex("O'Neil press")] }));
    expect(exerciseRows().map((row) => row.name)).toEqual(["Abc", "Bat", "O'Neil press", "A%", "B_t"]);
  });

  test("SN-13 R-DB-EXERCISE R-DB-SLIDER-STEP: the stored slider step is looked up by trimmed name, the lowest id winning", async () => {
    await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    sql("INSERT INTO Exercise (name, slider_step) VALUES ('Squat', 5)");
    expect(await getExerciseSliderStep(" Squat \n")).toBe(2.5);
    expect(await getExerciseSliderStep("Squat")).toBe(2.5);
  });

  test.each(["Lunge", "squat", "", "   "])("SN-14 R-DB-EXERCISE: looking up the slider step of %j gives nothing", async (name) => {
    await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    expect(await getExerciseSliderStep(name)).toBeUndefined();
  });
});
