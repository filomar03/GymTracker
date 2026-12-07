import { fireEvent, screen, within } from "@testing-library/react-native";

import { PlanPalette } from "@/constants/theme";

import { sessionInProgress } from "@/services/tracking";
import { createPlan, deletePlan, modifyPlan } from "@/services/workout";

import { failReads, snapshotDb, sql } from "../../test/db";
import { ex, planInput, trackSession } from "../../test/factories";
import {
  currentAlert,
  doubleTap,
  expectDialog,
  expectNoDialog,
  findHosts,
  goBack,
  headerTitles,
  longPressCard,
  pressButton,
  pressCreate,
  pressDialogButton,
  renderApp,
  settle,
} from "../../test/render";
import { advanceClock, at } from "../../test/time";

const NOW = "2026-10-30T12:00:00.000Z";
const plan = (title: string) => createPlan(planInput({ title, exercises: [ex("Bench", { sets: 1 })] }));
const sessions = () => sql<{ id: number; ended_at: string | null }>("SELECT id, ended_at FROM Session ORDER BY id");
const cardTitles = () => screen.getAllByText(/^(Alpha|Beta|Gamma)$/).map((node) => node.children.join(""));

describe("the list", () => {
  test("UI-H01 R-HOME-1: the app bar title is 'Workout plans', and the create control opens create", async () => {
    await renderApp("/");
    expect(headerTitles()).toContain("Workout plans");
    await pressCreate();
    expect(screen).toHavePathname("/workouts/create");
  });

  test("UI-H01 R-HOME-1: no visible text other than plan titles contains 'workout'", async () => {
    await plan("Workout day");
    await renderApp("/");
    const matches = screen.getAllByText(/workout/i).map((node) => node.children.join(""));
    // The other matches are the app bar's title and the label of the tab bar, outside the screen.
    expect(matches.sort()).toEqual(["Workout day", "Workout plans", "Workout plans"]);
    const tabButton = screen.getByRole("button", { name: "Workout plans, tab, 1 of 2" });
    expect(within(tabButton).getByText("Workout plans")).toBeOnTheScreen();
  });

  test("UI-H02 SG-4 R-HOME-2 R-PLAN-MRU: cards come in least-recently-tracked order with their last-tracked date and estimate", async () => {
    const alpha = await plan("Alpha");
    const beta = await plan("Beta");
    await plan("Gamma");
    await trackSession(alpha, { at: "2025-03-05T10:00:00.000Z", end: "2025-03-05T10:45:00.000Z" });
    await trackSession(beta, { at: "2026-10-21T10:00:00.000Z", end: "2026-10-21T11:00:00.000Z" });
    at(NOW);
    await renderApp("/");

    expect(cardTitles()).toEqual(["Gamma", "Alpha", "Beta"]);
    expect(screen.getByText("Last tracked 21 Oct")).toBeOnTheScreen();
    expect(screen.getByText("60 min estimated duration")).toBeOnTheScreen();
    expect(screen.getByText("Last tracked 5 Mar 2025")).toBeOnTheScreen();
    expect(screen.getByText("45 min estimated duration")).toBeOnTheScreen();
    expect(screen.getByText("Never tracked")).toBeOnTheScreen();
    expect(screen.getByText("No duration estimate")).toBeOnTheScreen();
  });

  test("UI-H03 R-HOME-4: with no plans it shows 'No plans yet.' and a create button", async () => {
    await renderApp("/");
    expect(screen.getByText("No plans yet.")).toBeOnTheScreen();
    await pressButton("Create your first plan");
    expect(screen).toHavePathname("/workouts/create");
  });
});

describe("tapping a card", () => {
  test("UI-H04 R-HOME-5 R-SES-START: a tap starts a session and opens tracking", async () => {
    const id = await plan("Alpha");
    await renderApp("/");
    await fireEvent.press(screen.getByText("Alpha"));
    await settle();
    expect(screen).toHavePathname(`/workouts/tracking/${id}`);
    expect(await sessionInProgress()).toMatchObject({ planId: id });
  });

  async function homeWithSession() {
    const alpha = await plan("Alpha");
    await plan("Beta");
    const session = await trackSession(alpha, { at: NOW, end: null });
    await renderApp("/");
    return { alpha, session };
  }

  test("UI-H05 R-HOME-7: a tap while a session is in progress shows the choice and creates nothing", async () => {
    await homeWithSession();
    await fireEvent.press(screen.getByText("Beta"));
    await expectDialog("In progress: Alpha");
    await pressDialogButton("Cancel");
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0].ended_at).toBeNull();
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-H22 R-HOME-5 R-HOME-7: a tap on the tracked plan's card opens its tracking with no dialog and creates no session", async () => {
    const { alpha } = await homeWithSession();
    await fireEvent.press(screen.getByText("Alpha"));
    await settle();
    expectNoDialog();
    expect(screen).toHavePathname(`/workouts/tracking/${alpha}`);
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0].ended_at).toBeNull();
  });

  test("UI-H22 R-HOME-5 R-HOME-7 R-PLAN-MODIFY: after a mid-session modify, a tap on the clone's card opens the original version's tracking", async () => {
    const alpha = await plan("Alpha");
    await trackSession(alpha, { at: NOW, end: null });
    const clone = await modifyPlan(alpha, planInput({ title: "Alpha", exercises: [ex("Bench", { sets: 2 })] }));
    expect(clone).not.toBe(alpha);
    await renderApp("/");
    await fireEvent.press(screen.getByText("Alpha"));
    await settle();
    expectNoDialog();
    expect(screen).toHavePathname(`/workouts/tracking/${alpha}`);
    expect(sessions()).toHaveLength(1);
  });

  test("UI-H20 R-HOME-7: the choice on a plan-card tap offers no Edit", async () => {
    await homeWithSession();
    await fireEvent.press(screen.getByText("Beta"));
    await expectDialog("In progress: Alpha");
    const labels = within(currentAlert()!)
      .getAllByRole("button")
      .map((button) => within(button).queryAllByText(/.*/)[0]?.children.join(""))
      .filter((label) => label !== undefined);
    expect(labels).toEqual(["Resume", "Complete", "Discard", "Cancel"]);
    await pressDialogButton("Cancel");
  });

  test("UI-H05 R-HOME-7: Resume opens tracking of the session's plan", async () => {
    const { alpha } = await homeWithSession();
    await fireEvent.press(screen.getByText("Beta"));
    await expectDialog("In progress: Alpha");
    await pressDialogButton("Resume");
    await settle();
    expect(screen).toHavePathname(`/workouts/tracking/${alpha}`);
  });

  test("UI-H05 R-HOME-7 R-SES-COMPLETE: Complete sets ended_at", async () => {
    await homeWithSession();
    await fireEvent.press(screen.getByText("Beta"));
    await expectDialog("In progress: Alpha");
    await pressDialogButton("Complete");
    await settle();
    expect(sessions()[0].ended_at).not.toBeNull();
    expect(await screen.findByText(/Last tracked/)).toBeOnTheScreen();
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
  });

  test("UI-H05 R-HOME-7 R-SES-DELETE: Discard asks 'Discard this session?' and then deletes", async () => {
    await homeWithSession();
    await fireEvent.press(screen.getByText("Beta"));
    await expectDialog("In progress: Alpha");
    await pressDialogButton("Discard");
    await expectDialog("Discard this session?");
    expect(sessions()).toHaveLength(1);
    await pressDialogButton("Discard");
    await settle();
    expect(sessions()).toEqual([]);
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
  });

  test("UI-H05 R-HOME-7: cancelling the discard confirmation changes nothing", async () => {
    await homeWithSession();
    const before = snapshotDb();
    await fireEvent.press(screen.getByText("Beta"));
    await expectDialog("In progress: Alpha");
    await pressDialogButton("Discard");
    await expectDialog("Discard this session?");
    await pressDialogButton("Cancel");
    expect(snapshotDb()).toEqual(before);
    expectNoDialog();
  });

  test("UI-H08 R-HOME-5 R-HOME-7: a double tap on a card creates one session and shows no dialog over tracking", async () => {
    await plan("Alpha");
    await renderApp("/");
    const [card] = screen.getAllByRole("button").filter((button) => within(button).queryByText("Alpha"));
    await doubleTap(card);
    await settle();
    expect(sessions()).toHaveLength(1);
    const open = findHosts((props) => props.accessibilityRole === "alert").length;
    if (open > 0) await pressDialogButton("Cancel");
    expect(open).toBe(0);
    expect(screen).toHavePathname("/workouts/tracking/1");
  });

  test("UI-H23 R-HOME-5: a double tap on a card opens one tracking screen, so one back returns home, where a tap opens it again", async () => {
    await plan("Alpha");
    await renderApp("/");
    const [card] = screen.getAllByRole("button").filter((button) => within(button).queryByText("Alpha"));
    await doubleTap(card);
    await settle();
    expect(screen).toHavePathname("/workouts/tracking/1");
    await goBack();
    expect(screen).toHavePathname("/workouts");
    // Back home, the card opens tracking again.
    await fireEvent.press(screen.getByText("Alpha"));
    await settle();
    expect(screen).toHavePathname("/workouts/tracking/1");
  });
});

describe("the long-press menu", () => {
  test("UI-H06 R-HOME-6: a long-press shows View, Edit, Delete and Cancel and does not start a session", async () => {
    await plan("Alpha");
    await renderApp("/");
    await longPressCard("Alpha");
    const alert = await expectDialog("Alpha", "Choose an action");
    expect(
      within(alert)
        .getAllByRole("button")
        .map((button) => button.props.accessibilityLabel),
    ).toEqual(["View", "Edit", "Delete", "Cancel"]);
    expect(sessions()).toEqual([]);
    await pressDialogButton("Cancel");
    expect(sessions()).toEqual([]);
  });

  test("UI-H06 R-HOME-6: View and Edit open their screens", async () => {
    const id = await plan("Alpha");
    await renderApp("/");
    await longPressCard("Alpha");
    await expectDialog("Alpha");
    await pressDialogButton("View");
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${id}`);
    await goBack();
    await longPressCard("Alpha");
    await expectDialog("Alpha");
    await pressDialogButton("Edit");
    await settle();
    expect(screen).toHavePathname(`/workouts/edit/${id}`);
  });

  async function confirmDelete(title: string) {
    await longPressCard(title);
    await expectDialog(title);
    await pressDialogButton("Delete");
    await expectDialog("Delete this plan?", `"${title}" will be removed from the home screen.`);
    await pressDialogButton("Delete");
    await settle();
  }

  test("UI-H07 R-HOME-6 R-PLAN-DELETE: deleting a plan with no sessions removes the card and hard-deletes it", async () => {
    await plan("Alpha");
    await renderApp("/");
    await confirmDelete("Alpha");
    expect(screen.queryByText("Alpha")).not.toBeOnTheScreen();
    expect(sql("SELECT id FROM WorkoutPlan")).toEqual([]);
  });

  test("UI-H07 R-HOME-6 R-PLAN-DELETE: deleting a plan with sessions removes the card and keeps them, reachable from Progress", async () => {
    const id = await plan("Alpha");
    at("2026-10-30T09:00:00.000Z");
    await trackSession(id, { at: "2026-10-29T10:00:00.000Z" });
    at(NOW);
    await renderApp("/");
    await confirmDelete("Alpha");
    expect(screen.queryByText("Alpha")).not.toBeOnTheScreen();
    expect(sql("SELECT hidden FROM WorkoutPlan")).toEqual([{ hidden: 1 }]);
    expect(sessions()).toHaveLength(1);

    await fireEvent.press(screen.getByRole("button", { name: "Progress, tab, 2 of 2" }));
    await settle();
    await pressButton("Thursday 29 October");
    expect(screen).toHavePathname("/progress/session/1");
    expect(screen.getByText("Alpha")).toBeOnTheScreen();
  });

  test("UI-H07 R-HOME-6: cancelling the confirmation changes nothing", async () => {
    await plan("Alpha");
    await renderApp("/");
    const before = snapshotDb();
    await longPressCard("Alpha");
    await expectDialog("Alpha");
    await pressDialogButton("Delete");
    await expectDialog("Delete this plan?");
    await pressDialogButton("Cancel");
    expect(snapshotDb()).toEqual(before);
    expect(screen.getByText("Alpha")).toBeOnTheScreen();
  });
});

describe("refreshing", () => {
  test("UI-H09 R-HOME-2 R-PLAN-MRU: after Complete on the tracking screen, home shows the new order, date and estimate", async () => {
    await plan("Alpha");
    const beta = await plan("Beta");
    await trackSession(beta, { at: "2026-10-01T10:00:00.000Z", end: "2026-10-01T10:30:00.000Z" });
    at(NOW);
    await renderApp("/");
    expect(cardTitles()).toEqual(["Alpha", "Beta"]);

    await fireEvent.press(screen.getByText("Alpha"));
    await settle();
    advanceClock(20 * 60_000);
    await fireEvent.press(screen.getByLabelText("Complete workout"));
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await settle();

    expect(screen).toHavePathname("/workouts");
    expect(cardTitles()).toEqual(["Beta", "Alpha"]);
    expect(screen.getByText("Last tracked 30 Oct")).toBeOnTheScreen();
    expect(screen.getByText("20 min estimated duration")).toBeOnTheScreen();
  });

  test("UI-H10 R-HOME-5 R-LAYER-2: a plan archived after render shows 'Cannot start tracking' and does not navigate", async () => {
    const id = await plan("Alpha");
    await trackSession(id, { at: "2026-10-01T10:00:00.000Z" });
    at(NOW);
    await renderApp("/");
    await deletePlan(id);
    await fireEvent.press(screen.getByText("Alpha"));
    await expectDialog("Cannot start tracking", `Cannot start a session: plan ${id} is archived, only active plans can be tracked`);
    await pressDialogButton("OK");
    expect(screen).toHavePathname("/workouts");
    expect(await sessionInProgress()).toBeNull();
  });

  test("UI-H11 R-LAYER-2: if getActivePlans fails, the screen shows an alert and does not crash", async () => {
    await plan("Alpha");
    const restore = failReads(/MAX\(s\.started_at\)/);
    await renderApp("/");
    await expectDialog("Could not load workouts", "injected");
    await pressDialogButton("OK");
    restore();
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-H12 R-HOME-3 R-HOME-8: the tracked plan's card stays listed, unchanged, while the Resume card shows", async () => {
    const alpha = await plan("Alpha");
    await plan("Beta");
    await trackSession(alpha, { at: "2026-10-01T10:00:00.000Z", end: "2026-10-01T10:30:00.000Z" });
    at(NOW);
    await renderApp("/");
    const before = screen.getAllByText(/^(Alpha|Beta|Last tracked.*|.* estimated duration|Never tracked|No duration estimate)$/).map((node) => node.children.join(""));
    await fireEvent.press(screen.getByText("Alpha"));
    await settle();
    await goBack();
    const after = screen.getAllByText(/^(Alpha|Beta|Last tracked.*|.* estimated duration|Never tracked|No duration estimate)$/).map((node) => node.children.join(""));
    expect(after).toEqual(before);
    expect(screen.getByText("Resume")).toBeOnTheScreen();
  });

  async function goThroughFocus() {
    await fireEvent.press(screen.getByRole("button", { name: "Progress, tab, 2 of 2" }));
    await settle();
    await fireEvent.press(screen.getByRole("button", { name: "Workout plans, tab, 1 of 2" }));
    await settle();
  }

  test("UI-H12 R-HOME-7: the choice dialog never appears on launch or on focus", async () => {
    const alpha = await plan("Alpha");
    await trackSession(alpha, { at: NOW, end: null });
    await renderApp("/");
    expectNoDialog();
    await goThroughFocus();
    expectNoDialog();
    expect(screen.getByText("Resume")).toBeOnTheScreen();
  });
});

describe("card colours", () => {
  test("UI-H21 R-HOME-2 R-PLAN-COLOR: each card shows a circle in its chain's palette colour, hidden from screen readers", async () => {
    at(NOW);
    await plan("Alpha");
    await plan("Beta");
    await plan("Gamma");
    await renderApp("/");
    expect(cardTitles()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(screen.queryAllByTestId("summary-card-mark")).toEqual([]);
    const marks = screen.getAllByTestId("summary-card-mark", { includeHiddenElements: true });
    expect(marks.map((mark) => mark.props.style.at(-1).backgroundColor)).toEqual(PlanPalette.slice(0, 3));
  });
});
