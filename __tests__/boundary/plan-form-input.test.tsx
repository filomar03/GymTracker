import { fireEvent, screen } from "@testing-library/react-native";

import { createPlan, getPlanDetail } from "@/services/workout";

import { recordWrites, snapshotDb, sql } from "../../test/db";
import { ex, planInput } from "../../test/factories";
import {
  expectDialog,
  fillPlanForm,
  formRow,
  type FormRow,
  openCreateScreen,
  pressButton,
  pressDialogButton,
  renderApp,
} from "../../test/render";

const plans = () => sql<{ title: string }>("SELECT title FROM WorkoutPlan");
const stored = () =>
  sql<{ sets: number; reps: number; rest_secs: number; name: string; tips: string | null }>(
    "SELECT we.sets, we.reps, we.rest_secs, e.name, e.tips FROM WorkoutExercise we JOIN Exercise e ON e.id = we.exercise_id ORDER BY we.position",
  );

/** Saves a one-row plan through the create screen. */
async function saveNewPlan(row: FormRow, title = "Push"): Promise<void> {
  await openCreateScreen();
  await fillPlanForm(title, [row]);
  await pressButton("Save plan");
}

/** Saves and expects the service's message, with nothing persisted. */
async function expectSaveRejected(row: FormRow, message: string, title = "Push"): Promise<void> {
  await saveNewPlan(row, title);
  await expectDialog("Could not save plan", message);
  await pressDialogButton("OK");
  const { WorkoutPlan, Exercise, WorkoutExercise } = snapshotDb();
  expect({ WorkoutPlan, Exercise, WorkoutExercise }).toEqual({ WorkoutPlan: [], Exercise: [], WorkoutExercise: [] });
}

describe("plan form", () => {
  test("B-01 R-PLAN-VALIDATE: empty sets are rejected with the service message, and nothing is persisted", async () => {
    await expectSaveRejected(formRow({ sets: "" }), "Exercise 1 (Bench) needs at least 1 set");
  });

  test("B-01 R-PLAN-VALIDATE: empty reps are rejected with the service message, and nothing is persisted", async () => {
    await expectSaveRejected(formRow({ reps: "" }), "Exercise 1 (Bench) needs at least 1 rep");
  });

  test.failing.each([[""], ["   "]])("B-02 KB-5 R-PLAN-VALIDATE: the rest field %j must be rejected", async (rest) => {
    await saveNewPlan(formRow({ rest }));
    await expectDialog("Could not save plan");
    await pressDialogButton("OK");
    expect(plans()).toEqual([]);
  });

  const MESSAGES = {
    sets: "Exercise 1 (Bench) needs at least 1 set",
    reps: "Exercise 1 (Bench) needs at least 1 rep",
    rest: "Exercise 1 (Bench) needs a rest time of 0 seconds or more",
  };

  test.each(
    (["sets", "reps", "rest"] as const).flatMap((field) => ["abc", "2.5", "-1"].map((text) => [field, text] as const)),
  )("B-03 R-PLAN-VALIDATE: %s of %j is rejected", async (field, text) => {
    await expectSaveRejected(formRow({ [field]: text }), MESSAGES[field]);
  });

  test.each(["", "   ", "abc", "1.5", "-1", "6"])("B-22 R-PLAN-VALIDATE R-DB-RIR: a RIR of %j is rejected with the service message, nothing persisted", async (rir) => {
    await expectSaveRejected(formRow({ rir }), "Exercise 1 (Bench) needs a RIR from 0 to 5");
  });

  test.each([
    [" 2 ", 2],
    ["0", 0],
    ["5", 5],
  ])("B-22 R-DB-RIR: a RIR of %j gives %d", async (rir, value) => {
    await saveNewPlan(formRow({ rir }));
    expect(sql<{ rir: number }>("SELECT rir FROM WorkoutExercise")).toEqual([{ rir: value }]);
  });

  test.each([" 3 ", "3.", "+3"])("B-04 R-PLAN-VALIDATE: %j gives 3", async (text) => {
    await saveNewPlan(formRow({ sets: text }));
    expect(stored()[0].sets).toBe(3);
  });

  test.each([
    ["1e1", 10],
    ["0x10", 16],
  ])("B-04 SG-13: %j gives %d, because the form uses Number()", async (text, value) => {
    await saveNewPlan(formRow({ reps: text }));
    expect(stored()[0].reps).toBe(value);
  });

  test("B-04 R-PLAN-VALIDATE: an Arabic-Indic digit is rejected", async () => {
    await expectSaveRejected(formRow({ sets: "٣" }), MESSAGES.sets);
  });

  test("B-05 R-PLAN-VALIDATE: the service trims the title", async () => {
    await saveNewPlan(formRow(), "  Push day \n");
    expect(plans()).toEqual([{ title: "Push day" }]);
  });

  test("B-05 R-PLAN-VALIDATE: a whitespace title is rejected", async () => {
    await expectSaveRejected(formRow(), "A plan needs a title", "   ");
  });

  test("B-06 R-PLAN-MODIFY: clearing an exercise's tips in Edit clears them", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { tips: "elbows in" })] }));
    await renderApp(`/workouts/edit/${plan}`);
    await fireEvent.changeText(screen.getByDisplayValue("elbows in"), "");
    await pressButton("Save changes");
    expect((await getPlanDetail(plan))?.exercises[0].tips).toBeNull();
  });

  test("B-06 R-PLAN-CREATE: a new row reusing an exercise by name with blank tips keeps that exercise's tips", async () => {
    await createPlan(planInput({ title: "Old", exercises: [ex("Bench", { tips: "elbows in" })] }));
    await saveNewPlan(formRow({ name: "Bench", tips: "" }), "New");
    expect(sql("SELECT tips FROM Exercise WHERE name = 'Bench'")).toEqual([{ tips: "elbows in" }]);
  });

  test("B-06 R-PLAN-CREATE: a new exercise with blank tips is stored with NULL tips", async () => {
    await saveNewPlan(formRow({ tips: "   " }));
    expect(stored()[0].tips).toBeNull();
  });

  test("B-07 R-PLAN-VALIDATE: names are trimmed before submit", async () => {
    await saveNewPlan(formRow({ name: "  Bench \t" }));
    expect(stored()[0].name).toBe("Bench");
  });

  test("B-07 SG-8: a zero-width name passes", async () => {
    await saveNewPlan(formRow({ name: "​" }));
    expect(stored()[0].name).toBe("​");
  });

  test("B-08 R-CMP-FORM R-PLAN-VALIDATE: saving with every row deleted shows the service's 'A plan needs at least one exercise' and calls no service", async () => {
    await openCreateScreen();
    await fireEvent.changeText(screen.getByPlaceholderText("Plan name"), "Push");
    await fireEvent.press(screen.getByLabelText("Delete exercise"));
    const log = recordWrites();
    await pressButton("Save plan");
    await expectDialog("A plan needs at least one exercise");
    await pressDialogButton("OK");
    expect(log.writes()).toEqual([]);
  });
});
