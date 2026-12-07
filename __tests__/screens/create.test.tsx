import { act, fireEvent, screen, within } from "@testing-library/react-native";

import { KEYBOARD_GAP } from "@/components/keyboard-scroll-view";
import type { ExerciseRowProps } from "@/components/exercise-row";
import { createPlan, deletePlan, getPlanDetail } from "@/services/workout";

import { snapshotDb, sql } from "../../test/db";
import { ex, planInput } from "../../test/factories";
import {
  commitName,
  doubleTap,
  expectDialog,
  fillPlanForm,
  fillRow,
  formRow,
  type FormRow,
  goBack,
  numberFields,
  openCreateScreen,
  pressButton,
  pressDialogButton,
  settle,
  stepField,
  keyboardScrollViewOf,
} from "../../test/render";

/** The latest props of each row, so a test can drive the JS side of its drag gesture. */
const mockRows: Record<number, ExerciseRowProps> = {};

jest.mock("@/components/exercise-row", () => {
  const actual = jest.requireActual("@/components/exercise-row");
  return {
    ...actual,
    ExerciseRow: (props: ExerciseRowProps) => {
      mockRows[props.index] = props;
      return <actual.ExerciseRow {...props} />;
    },
  };
});

const plans = () => sql<{ id: number; title: string }>("SELECT id, title FROM WorkoutPlan ORDER BY id");
const storedNames = () =>
  sql<{ name: string }>(
    "SELECT e.name FROM WorkoutExercise we JOIN Exercise e ON e.id = we.exercise_id ORDER BY we.position",
  ).map((row) => row.name);

async function save(title: string, rows: FormRow[]) {
  await openCreateScreen();
  await fillPlanForm(title, rows);
  await pressButton("Save plan");
}

describe("create screen", () => {
  const CASES: [string, string, FormRow[], string][] = [
    ["a blank title", "   ", [formRow()], "A plan needs a title"],
    ["a blank name", "Push", [formRow({ name: "  " })], "Exercise 1 needs a name"],
    ["empty sets", "Push", [formRow({ sets: "" })], "Exercise 1 (Bench) needs at least 1 set"],
    ["empty reps", "Push", [formRow({ reps: "" })], "Exercise 1 (Bench) needs at least 1 rep"],
    ["sets of abc", "Push", [formRow({ sets: "abc" })], "Exercise 1 (Bench) needs at least 1 set"],
    ["reps of 2.5", "Push", [formRow({ reps: "2.5" })], "Exercise 1 (Bench) needs at least 1 rep"],
    ["sets of -1", "Push", [formRow({ sets: "-1" })], "Exercise 1 (Bench) needs at least 1 set"],
    ["rest of -1", "Push", [formRow({ rest: "-1" })], "Exercise 1 (Bench) needs a rest time of 0 seconds or more"],
    ["rest of abc", "Push", [formRow({ rest: "abc" })], "Exercise 1 (Bench) needs a rest time of 0 seconds or more"],
    ["rest of 2.5", "Push", [formRow({ rest: "2.5" })], "Exercise 1 (Bench) needs a rest time of 0 seconds or more"],
    ["a blank slider step", "Push", [formRow({ sliderStep: "" })], "Exercise 1 (Bench) needs a slider step greater than 0"],
    ["a slider step of abc", "Push", [formRow({ sliderStep: "abc" })], "Exercise 1 (Bench) needs a slider step greater than 0"],
    ["a slider step of 0", "Push", [formRow({ sliderStep: "0" })], "Exercise 1 (Bench) needs a slider step greater than 0"],
    ["a slider step of -1", "Push", [formRow({ sliderStep: "-1" })], "Exercise 1 (Bench) needs a slider step greater than 0"],
  ];

  test.each(CASES)("UI-C01 R-CREATE-3 R-PLAN-VALIDATE: %s shows 'Could not save plan' with the service message and persists nothing", async (_name, title, rows, message) => {
    const before = snapshotDb();
    await save(title, rows);
    await expectDialog("Could not save plan", message);
    await pressDialogButton("OK");
    expect(snapshotDb()).toEqual(before);
    expect(screen).toHavePathname("/workouts/create");
  });

  test("UI-C02 R-CREATE-3: an empty rest field shows a message", async () => {
    await save("Push", [formRow({ rest: "" })]);
    await expectDialog("Could not save plan", "Exercise 1 (Bench) needs a rest time of 0 seconds or more");
    await pressDialogButton("OK");
    expect(plans()).toEqual([]);
  });

  test("UI-C03 R-CREATE-3 R-PLAN-CREATE: a valid save returns to home, where the new card appears", async () => {
    await save("Push", [formRow(), formRow({ name: "Squat" })]);
    expect(screen).toHavePathname("/workouts");
    expect(await screen.findByText("Push")).toBeOnTheScreen();
    expect(plans()).toMatchObject([{ title: "Push" }]);
    expect(storedNames()).toEqual(["Bench", "Squat"]);
  });

  test("UI-C04 R-CREATE-2: rows saved after a drag keep the displayed order", async () => {
    await openCreateScreen();
    await fillPlanForm("Push", [formRow({ name: "A" }), formRow({ name: "B" }), formRow({ name: "C" })]);
    await act(async () => {
      [100, 50, 70].forEach((height, index) => mockRows[index].onMeasured(index, height));
    });
    await act(async () => mockRows[0].onDragStart?.(0));
    await act(async () => mockRows[0].onDragMove?.(160));
    await act(async () => mockRows[0].onDragEnd?.());
    const displayed = screen.getAllByPlaceholderText("Exercise").map((input) => input.props.value);
    expect(displayed).toEqual(["B", "C", "A"]);
    await pressButton("Save plan");
    expect(storedNames()).toEqual(["B", "C", "A"]);
  });

  test.failing("UI-C05 KB-7 R-CREATE-3: a double tap on 'Save plan' creates exactly one plan", async () => {
    await openCreateScreen();
    await fillPlanForm("Push", [formRow()]);
    await doubleTap(screen.getByLabelText("Save plan"));
    await settle();
    expect(plans()).toHaveLength(1);
  });

  test("UI-C06 R-CREATE-3: going back without saving persists nothing", async () => {
    await openCreateScreen();
    await fillPlanForm("Draft", [formRow()]);
    const before = snapshotDb();
    await goBack();
    expect(screen).toHavePathname("/workouts");
    expect(snapshotDb()).toEqual(before);
    expect(screen.queryByText("Draft")).not.toBeOnTheScreen();
  });

  test("UI-C07 SG-10 R-DB-EXERCISE: recreating an exercise name whose plans were all deleted, with blank tips, brings back the old tips", async () => {
    const old = await createPlan(planInput({ title: "Old", exercises: [ex("Bench", { tips: "elbows in" })] }));
    await deletePlan(old);
    await save("New", [formRow({ tips: "" })]);
    const [{ id }] = plans();
    expect((await getPlanDetail(id))?.exercises[0].tips).toBe("elbows in");
    expect(within(screen.getByRole("button", { name: /New/ })).getByText("New")).toBeOnTheScreen();
    await fireEvent(screen.getByText("New"), "longPress");
    await expectDialog("New");
    await pressDialogButton("View");
    await settle();
    expect(screen.getByText("elbows in")).toBeOnTheScreen();
  });

  test("UI-C08 R-CREATE-1: the screen starts with one empty row whose slider step is 0.5, and the saved step is stored on the exercise", async () => {
    await openCreateScreen();
    expect(screen.getAllByPlaceholderText("Exercise").map((input) => input.props.value)).toEqual([""]);
    expect(stepField(0).props.value).toBe("0.5");
    await fillPlanForm("Legs", [formRow({ name: "Squat", sliderStep: "2.5" })]);
    await pressButton("Save plan");
    const [{ id }] = plans();
    expect((await getPlanDetail(id))?.exercises[0].sliderStep).toBe(2.5);
  });

  test("UI-C08 R-CREATE-1: committing an existing exercise's name prefills its stored step, and saving keeps it", async () => {
    await createPlan(planInput({ title: "Old", exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    await openCreateScreen();
    await fillPlanForm("New", [formRow({ name: "Squat" })]);
    await commitName(0);
    expect(stepField(0).props.value).toBe("2.5");
    await pressButton("Save plan");
    expect(sql("SELECT name, slider_step FROM Exercise")).toEqual([{ name: "Squat", slider_step: 2.5 }]);
  });
});

describe("the keyboard", () => {
  test("UI-C10 R-CREATE-1 R-DB-RIR: a new row's RIR starts empty, a typed RIR is stored, and it isn't prefilled from another plan's exercise", async () => {
    await createPlan(planInput({ title: "Old", exercises: [ex("Squat", { rir: 3 })] }));
    await openCreateScreen();
    expect(numberFields(0).rir.props.value).toBe("");
    await fillPlanForm("New", [formRow({ name: "Squat", rir: undefined })]);
    await commitName(0);
    expect(numberFields(0).rir.props.value).toBe("");
    await fillRow(0, { rir: "1" });
    await pressButton("Save plan");
    expect(screen).toHavePathname("/workouts");
    const id = plans().find((plan) => plan.title === "New")!.id;
    expect((await getPlanDetail(id))?.exercises[0].rir).toBe(1);
  });

  test("UI-C10 R-CREATE-3 R-PLAN-VALIDATE: an invalid RIR shows 'Could not save plan' with the service message and persists nothing", async () => {
    const before = snapshotDb();
    await save("Push", [formRow({ rir: "7" })]);
    await expectDialog("Could not save plan", "Exercise 1 (Bench) needs a RIR from 0 to 5");
    await pressDialogButton("OK");
    expect(snapshotDb()).toEqual(before);
  });

  test("UI-C09 R-KBD-1: the form scrolls in the shared keyboard-aware view, keeping a focused field above the keyboard", async () => {
    await openCreateScreen();
    const view = keyboardScrollViewOf(screen.getByPlaceholderText("Plan name"));
    expect(view.props.bottomOffset).toBe(KEYBOARD_GAP);
    expect(view.props.keyboardShouldPersistTaps).toBe("handled");
  });
});
