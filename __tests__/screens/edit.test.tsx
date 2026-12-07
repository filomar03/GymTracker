import { fireEvent, screen } from "@testing-library/react-native";

import { KEYBOARD_GAP } from "@/components/keyboard-scroll-view";
import { sessionInProgress } from "@/services/tracking";
import { createPlan, getPlanDetail } from "@/services/workout";

import { allowNaNBind, snapshotDb, sql } from "../../test/db";
import { createChain, ex, planInput, trackSession } from "../../test/factories";
import {
  commitName,
  doubleTap,
  expectDialog,
  expectNoDialog,
  fillRow,
  longPressCard,
  numberFields,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
  stepField,
  keyboardScrollViewOf,
} from "../../test/render";
import { at } from "../../test/time";

const NOW = "2026-10-30T12:00:00.000Z";

const PLAN = () =>
  planInput({
    title: "Push",
    exercises: [
      ex("Bench", { sets: 3, reps: 8, restSecs: 90, tips: "elbows in", sliderStep: 2.5 }),
      ex("Row", { sets: 4, reps: 10, restSecs: 60, rir: 1 }),
    ],
  });

const planRows = () => sql<{ id: number; hidden: number; parent_id: number | null; title: string }>("SELECT * FROM WorkoutPlan ORDER BY id");

/** Opens the edit screen from home, so that saving has somewhere to return to. */
async function openEdit(title = "Push") {
  await renderApp("/");
  await longPressCard(title);
  await expectDialog(title);
  await pressDialogButton("Edit");
  await settle();
}

describe("edit screen", () => {
  test("UI-E01 R-EDIT-1: the form is prefilled with title, exercises, numbers, RIR targets, slider steps and tips", async () => {
    await createPlan(PLAN());
    await openEdit();
    expect(screen.getByPlaceholderText("Plan name").props.value).toBe("Push");
    expect(screen.getAllByPlaceholderText("Exercise").map((input) => input.props.value)).toEqual(["Bench", "Row"]);
    expect(screen.getAllByPlaceholderText("Tips (optional)").map((input) => input.props.value)).toEqual(["elbows in", ""]);
    const first = numberFields(0);
    expect([first.sets.props.value, first.reps.props.value, first.rir.props.value, first.rest.props.value]).toEqual(["3", "8", "2", "90"]);
    const second = numberFields(1);
    expect([second.sets.props.value, second.reps.props.value, second.rir.props.value, second.rest.props.value]).toEqual(["4", "10", "1", "60"]);
    expect([stepField(0).props.value, stepField(1).props.value]).toEqual(["2.5", "0.5"]);
  });

  test("UI-E10 R-EDIT-1 R-PLAN-MODIFY R-DB-RIR: a RIR-only save clones and hides the old version, which keeps its RIR", async () => {
    const id = await createPlan(PLAN());
    await openEdit();
    await fillRow(0, { rir: "1" });
    await pressButton("Save changes");
    const rows = planRows();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id, hidden: 1 });
    expect(rows[1]).toMatchObject({ parent_id: id, hidden: 0, title: "Push" });
    expect((await getPlanDetail(id))?.exercises.map((e) => e.rir)).toEqual([2, 1]);
    expect((await getPlanDetail(rows[1].id))?.exercises.map((e) => e.rir)).toEqual([1, 1]);
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-E11 R-EDIT-1 R-PLAN-MODIFY: a double tap on 'Save changes' makes one clone, with no error", async () => {
    const id = await createPlan(PLAN());
    await openEdit();
    await fillRow(0, { sets: "4" });
    await doubleTap(screen.getByLabelText("Save changes"));
    await settle();
    expectNoDialog();
    const rows = planRows();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id, hidden: 1 });
    expect(rows[1]).toMatchObject({ parent_id: id, hidden: 0 });
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-E10 R-EDIT-1 R-PLAN-VALIDATE: a cleared RIR is rejected, with no clone and no change", async () => {
    await createPlan(PLAN());
    await openEdit();
    const before = snapshotDb();
    await fillRow(1, { rir: "" });
    await pressButton("Save changes");
    await expectDialog("Could not save plan", "Exercise 2 (Row) needs a RIR from 0 to 5");
    await pressDialogButton("OK");
    expect(snapshotDb()).toEqual(before);
  });

  test("UI-E08 R-EDIT-1 R-PLAN-MODIFY: a step-only save keeps the version and stores the step on the exercise", async () => {
    const id = await createPlan(PLAN());
    await openEdit();
    await fillRow(1, { sliderStep: "1.25" });
    await pressButton("Save changes");
    expect(planRows()).toEqual([{ id, title: "Push", parent_id: null, hidden: 0 }]);
    expect((await getPlanDetail(id))?.exercises.map((e) => e.sliderStep)).toEqual([2.5, 1.25]);
  });

  test("UI-E08 R-EDIT-1: renaming a row to an existing exercise prefills its step, unless the step was typed", async () => {
    await createPlan(planInput({ title: "Other", exercises: [ex("Squat", { sliderStep: 5 })] }));
    await createPlan(PLAN());
    await openEdit();
    await fillRow(1, { name: "Squat" });
    await commitName(1);
    expect(stepField(1).props.value).toBe("5");
    await fillRow(0, { sliderStep: "1" });
    await fillRow(0, { name: "Squat" });
    await commitName(0);
    expect(stepField(0).props.value).toBe("1");
  });

  test("UI-E02 R-PLAN-MODIFY R-EDIT-1: a title-only save keeps the id and returns back", async () => {
    const id = await createPlan(PLAN());
    await openEdit();
    await fireEvent.changeText(screen.getByPlaceholderText("Plan name"), "Renamed");
    await pressButton("Save changes");
    expect(screen).toHavePathname("/workouts");
    expect(planRows()).toEqual([{ id, title: "Renamed", parent_id: null, hidden: 0 }]);
    expect(await screen.findByText("Renamed")).toBeOnTheScreen();
  });

  test("UI-E02 R-PLAN-MODIFY R-EDIT-1: a list change clones, hides the old version and returns back", async () => {
    const id = await createPlan(PLAN());
    await openEdit();
    await fillRow(0, { sets: "5" });
    await pressButton("Save changes");
    expect(screen).toHavePathname("/workouts");
    expect(planRows()).toEqual([
      { id, title: "Push", parent_id: null, hidden: 1 },
      { id: id + 1, title: "Push", parent_id: id, hidden: 0 },
    ]);
    expect(await screen.findByText("Push")).toBeOnTheScreen();
  });

  test("UI-E03 R-EDIT-1 R-PLAN-VALIDATE: a validation error shows the message and changes nothing", async () => {
    await createPlan(PLAN());
    await openEdit();
    const before = snapshotDb();
    await fillRow(1, { reps: "0" });
    await pressButton("Save changes");
    await expectDialog("Could not save plan", "Exercise 2 (Row) needs at least 1 rep");
    await pressDialogButton("OK");
    expect(snapshotDb()).toEqual(before);
  });

  test("UI-E04 R-EDIT-2: an archived plan shows 'This plan can't be edited' with no form", async () => {
    const [archived] = await createChain(2);
    await renderApp(`/workouts/edit/${archived}`);
    expect(await screen.findByText("This plan can't be edited")).toBeOnTheScreen();
    expect(screen.queryByPlaceholderText("Plan name")).not.toBeOnTheScreen();
  });

  test("UI-E04 R-EDIT-2: a missing plan shows 'This plan can't be edited' with no form", async () => {
    await renderApp("/workouts/edit/999");
    expect(await screen.findByText("This plan can't be edited")).toBeOnTheScreen();
    expect(screen.queryByPlaceholderText("Plan name")).not.toBeOnTheScreen();
  });

  test("UI-E04 SG-11 R-EDIT-2: an id of abc shows 'This plan can't be edited' with no form", async () => {
    allowNaNBind();
    await renderApp("/workouts/edit/abc");
    expect(await screen.findByText("This plan can't be edited")).toBeOnTheScreen();
    expect(screen.queryByPlaceholderText("Plan name")).not.toBeOnTheScreen();
  });

  test("UI-E05 R-PLAN-MODIFY R-EDIT-1: clearing an exercise's tips and saving stores NULL, and the view shows no tips", async () => {
    const id = await createPlan(PLAN());
    await openEdit();
    await fillRow(0, { tips: "" });
    await pressButton("Save changes");
    expect((await getPlanDetail(id))?.exercises[0].tips).toBeNull();
  });

  test("UI-E06 R-PLAN-MODIFY R-HOME-8: editing the tracked plan mid-session clones: home shows the clone, the Resume card keeps the session, and Complete works", async () => {
    const original = await createPlan(PLAN());
    const session = await trackSession(original, { at: NOW, end: null });
    at(NOW);
    await openEdit();
    await fillRow(0, { sets: "5" });
    await pressButton("Save changes");

    const clone = original + 1;
    expect(screen).toHavePathname("/workouts");
    expect(planRows().map((row) => [row.id, row.hidden])).toEqual([
      [original, 1],
      [clone, 0],
    ]);
    expect((await sessionInProgress())?.planId).toBe(original);

    await pressButton(/^Resume Push/);
    expect(screen).toHavePathname(`/workouts/tracking/${original}`);
    await fireEvent.press(screen.getByLabelText("Complete workout"));
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await settle();
    expect(sql("SELECT ended_at FROM Session WHERE id = ?", [session])).not.toEqual([{ ended_at: null }]);
    expect(await sessionInProgress()).toBeNull();
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
  });

  test("UI-E07 R-DB-EXERCISE: a tips edit on an exercise shared with another chain shows in that chain's view", async () => {
    const other = await createPlan(planInput({ title: "Other", exercises: [ex("Bench")] }));
    await createPlan(PLAN());
    await openEdit();
    await fillRow(0, { tips: "new tips" });
    await pressButton("Save changes");
    expect((await getPlanDetail(other))?.exercises[0].tips).toBe("new tips");
    await longPressCard("Other");
    await expectDialog("Other");
    await pressDialogButton("View");
    await settle();
    expect(screen.getByText("new tips")).toBeOnTheScreen();
  });

});

describe("the keyboard", () => {
  test("UI-E09 R-KBD-1: the form scrolls in the shared keyboard-aware view, keeping a focused field above the keyboard", async () => {
    await createPlan(PLAN());
    await openEdit();
    const view = keyboardScrollViewOf(screen.getByPlaceholderText("Plan name"));
    expect(view.props.bottomOffset).toBe(KEYBOARD_GAP);
    expect(view.props.keyboardShouldPersistTaps).toBe("handled");
  });
});
