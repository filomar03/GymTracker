import { fireEvent, screen } from "@testing-library/react-native";

import { Accent, PlanPalette } from "@/constants/theme";
import { createPlan, deletePlan, modifyPlan } from "@/services/workout";

import { sql } from "../../test/db";
import { ex, planInput, trackSession } from "../../test/factories";
import {
  expectDialog,
  goBack,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
} from "../../test/render";
import { at } from "../../test/time";

const NOW = "2026-10-21T12:00:00.000Z";

const newPlan = (title = "Push") => createPlan(planInput({ title }));
const highlightedDays = () => screen.queryAllByRole("button").map((b) => b.props.accessibilityLabel).filter((label) => /October|November|September|December/.test(label ?? ""));

/** The day's circle: the View around its number. */
const circle = (day: string) => screen.getByText(day).parent!;

const switchTab = async (name: "Progress, tab, 2 of 2" | "Workout plans, tab, 1 of 2") => {
  await fireEvent.press(screen.getByRole("button", { name }));
  await settle();
};

async function holdResumeCard() {
  await fireEvent(screen.getByRole("button", { name: /^Resume / }), "longPress");
}

describe("the calendar", () => {
  test("UI-P01 R-PROG-1: it opens on the current month with today ringed", async () => {
    at(NOW);
    await renderApp("/progress");
    expect(screen.getByText("October")).toBeOnTheScreen();
    expect(screen.getByText("2026")).toBeOnTheScreen();
    expect(circle("21")).toHaveStyle({ borderColor: Accent });
    expect(circle("20")).toHaveStyle({ borderColor: "transparent" });
    expect(screen.getByLabelText("Go to current month")).toBeDisabled();
  });

  test("UI-P01 R-PROG-2: days with completed sessions are highlighted, and other days are inert", async () => {
    await trackSession(await newPlan(), { at: "2026-10-05T10:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    expect(highlightedDays()).toEqual(["Monday 5 October"]);
    await fireEvent.press(screen.getByText("6"));
    expect(screen).toHavePathname("/progress");
  });

  test("UI-P02 R-PROG-2: a day with one session opens its detail", async () => {
    const plan = await newPlan();
    const session = await trackSession(plan, { at: "2026-10-05T10:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    await pressButton("Monday 5 October");
    expect(screen).toHavePathname(`/progress/session/${session}`);
  });

  test("UI-P02 R-PROG-2: a day with several sessions opens the day screen", async () => {
    const plan = await newPlan();
    await trackSession(plan, { at: "2026-10-05T09:00:00.000Z" });
    await trackSession(plan, { at: "2026-10-05T18:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    await pressButton("Monday 5 October");
    expect(screen).toHavePathname("/progress/day/2026-10-05");
  });

  test("UI-P03 R-CMP-CALENDAR: month and year stepping refetch", async () => {
    const plan = await newPlan();
    await trackSession(plan, { at: "2026-09-15T10:00:00.000Z" });
    await trackSession(plan, { at: "2025-10-20T10:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    expect(highlightedDays()).toEqual([]);
    await pressButton("Previous month");
    expect(screen.getByText("September")).toBeOnTheScreen();
    expect(highlightedDays()).toEqual(["Tuesday 15 September"]);
    await pressButton("Next month");
    await pressButton("Previous year");
    expect(screen.getByText("2025")).toBeOnTheScreen();
    expect(screen.getByLabelText("Monday 20 October")).toBeOnTheScreen();
    await pressButton("Go to current month");
    expect(screen.getByText("2026")).toBeOnTheScreen();
    expect(highlightedDays()).toEqual([]);
  });

  test("UI-P04 R-PROG-3: after Complete from the hold dialog the card goes and today is highlighted", async () => {
    await trackSession(await newPlan(), { at: "2026-10-21T10:00:00.000Z", end: null });
    at(NOW);
    await renderApp("/progress");
    expect(screen.getByText("Resume")).toBeOnTheScreen();
    expect(highlightedDays()).toEqual([]);
    await holdResumeCard();
    await expectDialog("In progress: Push");
    await pressDialogButton("Complete");
    await settle();
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
    expect(highlightedDays()).toEqual(["Wednesday 21 October"]);
  });

  test("UI-P04 R-PROG-3: after Discard from the hold dialog the card goes and the highlights are unchanged", async () => {
    const plan = await newPlan();
    await trackSession(plan, { at: "2026-10-05T10:00:00.000Z" });
    await trackSession(plan, { at: "2026-10-21T10:00:00.000Z", end: null });
    at(NOW);
    await renderApp("/progress");
    await holdResumeCard();
    await expectDialog("In progress: Push");
    await pressDialogButton("Discard");
    await expectDialog("Discard this session?");
    await pressDialogButton("Discard");
    await settle();
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
    expect(highlightedDays()).toEqual(["Monday 5 October"]);
  });

  test("UI-P05 R-PROG-2b: an in-progress session's day is not highlighted", async () => {
    await trackSession(await newPlan(), { at: "2026-10-21T10:00:00.000Z", end: null });
    at(NOW);
    await renderApp("/progress");
    expect(highlightedDays()).toEqual([]);
    expect(circle("21")).not.toHaveStyle({ backgroundColor: Accent });
  });

  test("UI-P06 R-LAYER-2: a year past 9999 shows 'Could not load sessions', not a crash", async () => {
    at("9999-06-15T12:00:00.000Z");
    await renderApp("/progress");
    await pressButton("Next year");
    await expectDialog("Could not load sessions", "Invalid year: 10000");
    await pressDialogButton("OK");
    expect(screen.getByText("10000")).toBeOnTheScreen();
  });

  test("UI-P07 SG-15: after the clock passes midnight, the ring stays on the old day until the screen refocuses", async () => {
    at("2026-10-21T23:59:00.000Z");
    await renderApp("/progress");
    expect(circle("21")).toHaveStyle({ borderColor: Accent });
    at("2026-10-22T00:01:00.000Z");
    await settle();
    expect(circle("21")).toHaveStyle({ borderColor: Accent });
    expect(circle("22")).toHaveStyle({ borderColor: "transparent" });

    await switchTab("Workout plans, tab, 1 of 2");
    await switchTab("Progress, tab, 2 of 2");
    expect(circle("22")).toHaveStyle({ borderColor: Accent });
    expect(circle("21")).toHaveStyle({ borderColor: "transparent" });
  });

  test("UI-P07 SG-15: 'Today' stays on the old month across midnight until the screen refocuses", async () => {
    at("2026-10-31T23:59:00.000Z");
    await renderApp("/progress");
    expect(screen.getByLabelText("Go to current month")).toBeDisabled();
    at("2026-11-01T00:01:00.000Z");
    await settle();
    expect(screen.getByLabelText("Go to current month")).toBeDisabled();
    await switchTab("Workout plans, tab, 1 of 2");
    await switchTab("Progress, tab, 2 of 2");
    expect(screen.getByLabelText("Go to current month")).toBeEnabled();
  });

  test("UI-P08 R-CMP-CALENDAR R-SESS-6: a session deleted from its detail screen is no longer highlighted on return", async () => {
    const plan = await newPlan();
    await trackSession(plan, { at: "2026-10-05T10:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    await pressButton("Monday 5 October");
    await pressButton("Delete");
    await expectDialog("Delete this session?");
    await pressDialogButton("Delete");
    await settle();
    expect(screen).toHavePathname("/progress");
    expect(highlightedDays()).toEqual([]);
    expect(sql("SELECT id FROM Session")).toEqual([]);
  });

  test("UI-P08 R-CMP-CALENDAR: sessions recorded elsewhere show when the tab is shown again", async () => {
    const plan = await newPlan();
    at(NOW);
    await renderApp("/progress");
    expect(highlightedDays()).toEqual([]);
    await switchTab("Workout plans, tab, 1 of 2");
    await trackSession(plan, { at: "2026-10-06T10:00:00.000Z" });
    at(NOW);
    await switchTab("Progress, tab, 2 of 2");
    expect(highlightedDays()).toEqual(["Tuesday 6 October"]);
  });

  test("UI-P02 R-PROG-2: Back from a single session's detail returns to the calendar", async () => {
    await trackSession(await newPlan(), { at: "2026-10-05T10:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    await pressButton("Monday 5 October");
    await goBack();
    expect(screen).toHavePathname("/progress");
  });
});

describe("calendar colours", () => {
  test("UI-P09 R-PROG-2 R-PLAN-COLOR: a single-session day takes its chain's colour; a day with two sessions, even of one chain, stays Accent", async () => {
    const push = await newPlan("Push");
    const pull = await newPlan("Pull");
    await trackSession(pull, { at: "2026-10-05T10:00:00.000Z" });
    await trackSession(push, { at: "2026-10-06T10:00:00.000Z" });
    await trackSession(push, { at: "2026-10-07T09:00:00.000Z" });
    await trackSession(push, { at: "2026-10-07T18:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    expect(circle("5")).toHaveStyle({ backgroundColor: PlanPalette[1] });
    expect(circle("6")).toHaveStyle({ backgroundColor: PlanPalette[0] });
    expect(circle("7")).toHaveStyle({ backgroundColor: Accent });
  });

  test("UI-P09 R-PLAN-COLOR R-PLAN-DELETE: a deleted (hidden) plan's day keeps its colour", async () => {
    await newPlan("First");
    const gone = await newPlan("Gone");
    await trackSession(gone, { at: "2026-10-05T10:00:00.000Z" });
    await deletePlan(gone);
    at(NOW);
    await renderApp("/progress");
    expect(circle("5")).toHaveStyle({ backgroundColor: PlanPalette[1] });
  });

  test("UI-P09 R-PLAN-COLOR R-HOME-2: both versions of a cloned plan share a colour, the one of its home card", async () => {
    await newPlan("First");
    const v1 = await createPlan(planInput({ title: "Push", exercises: [ex("A")] }));
    await trackSession(v1, { at: "2026-10-05T10:00:00.000Z" });
    const v2 = await modifyPlan(v1, planInput({ title: "Push", exercises: [ex("B")] }));
    await trackSession(v2, { at: "2026-10-12T10:00:00.000Z" });
    at(NOW);
    await renderApp("/progress");
    expect(circle("5")).toHaveStyle({ backgroundColor: PlanPalette[1] });
    expect(circle("12")).toHaveStyle({ backgroundColor: PlanPalette[1] });
    await switchTab("Workout plans, tab, 1 of 2");
    const marks = screen.getAllByTestId("summary-card-mark", { includeHiddenElements: true });
    // Cards in MRU order: First (never tracked), then Push.
    expect(marks.map((mark) => mark.props.style)).toEqual([
      expect.arrayContaining([expect.objectContaining({ backgroundColor: PlanPalette[0] })]),
      expect.arrayContaining([expect.objectContaining({ backgroundColor: PlanPalette[1] })]),
    ]);
  });
});
