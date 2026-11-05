import { fireEvent, screen } from "@testing-library/react-native";

import { createPlan, deletePlan } from "@/services/workout";

import { sql } from "../../test/db";
import { planInput, trackSession } from "../../test/factories";
import {
  expectDialog,
  goBack,
  headerTitles,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
} from "../../test/render";
import { at } from "../../test/time";

const NOW = "2026-10-21T20:00:00.000Z";
const DAY = "2026-10-21";
const DAY_LABEL = "Wednesday 21 October";

const newPlan = (title = "Push") => createPlan(planInput({ title }));
const sessionIds = () => sql<{ id: number }>("SELECT id FROM Session ORDER BY id").map((row) => row.id);

/** Two completed sessions on `DAY`, on the plans titled Morning and Evening. */
async function twoSessions() {
  const morning = await trackSession(await newPlan("Morning"), { at: `${DAY}T08:15:00.000Z`, end: `${DAY}T08:45:00.000Z` });
  const evening = await trackSession(await newPlan("Evening"), { at: `${DAY}T18:30:00.000Z`, end: `${DAY}T19:30:00.000Z` });
  at(NOW);
  return { morning, evening };
}

/** The calendar, then the day screen through it, as a user reaches it. */
async function openDay() {
  await renderApp("/progress");
  await pressButton(DAY_LABEL);
  expect(screen).toHavePathname(`/progress/day/${DAY}`);
}

const holdCard = async (title: string) => fireEvent(screen.getByText(title), "longPress");

describe("the day screen", () => {
  test("UI-DY01 R-DAY-2: the title is the long local date", async () => {
    await twoSessions();
    await openDay();
    expect(headerTitles().some((title) => /^Wed,? 21 Oct 2026$/.test(title))).toBe(true);
  });

  test("UI-DY02 R-DAY-2: two or more sessions show cards with the title, the local start time and duration, oldest first", async () => {
    await twoSessions();
    await openDay();
    expect(screen.getAllByText(/^(Morning|Evening)$/).map((node) => node.children.join(""))).toEqual(["Morning", "Evening"]);
    expect(screen.getByText("Started at 08:15")).toBeOnTheScreen();
    expect(screen.getByText("Duration 30 min")).toBeOnTheScreen();
    expect(screen.getByText("Started at 18:30")).toBeOnTheScreen();
    expect(screen.getByText("Duration 60 min")).toBeOnTheScreen();
  });

  test("UI-DY02 R-PROG-2b: an in-progress session is not listed", async () => {
    const plan = await newPlan("Morning");
    await trackSession(plan, { at: `${DAY}T08:00:00.000Z` });
    await trackSession(plan, { at: `${DAY}T09:00:00.000Z` });
    await trackSession(await newPlan("Running"), { at: `${DAY}T10:00:00.000Z`, end: null });
    at(NOW);
    await openDay();
    expect(screen.getAllByText("Morning")).toHaveLength(2);
    expect(screen.queryByText("Running")).not.toBeOnTheScreen();
  });

  test("UI-DY03 R-DAY-2 R-DAY-5: tap a card, then Back from the detail: the calendar shows", async () => {
    const { morning } = await twoSessions();
    await openDay();
    await fireEvent.press(screen.getByText("Morning"));
    await settle();
    expect(screen).toHavePathname(`/progress/session/${morning}`);
    await goBack();
    expect(screen).toHavePathname("/progress");
  });

  test("UI-DY04 R-DAY-5: switching to Workouts and back to Progress shows the calendar", async () => {
    await twoSessions();
    await openDay();
    await pressButton("Workout plans, tab, 1 of 2");
    expect(screen).toHavePathname("/workouts");
    await pressButton("Progress, tab, 2 of 2");
    expect(screen).toHavePathname("/progress");
    expect(screen.getByLabelText(DAY_LABEL)).toBeOnTheScreen();
  });

  test("UI-DY05 R-DAY-5: Resume card tap, tracking, Back shows the calendar", async () => {
    await twoSessions();
    const plan = await newPlan("Running");
    await trackSession(plan, { at: `${DAY}T19:45:00.000Z`, end: null });
    at(NOW);
    await openDay();
    await pressButton(/^Resume Running/);
    expect(screen).toHavePathname(`/workouts/tracking/${plan}`);
    await goBack();
    expect(screen).toHavePathname("/progress");
  });

  test("UI-DY06 R-DAY-3 R-SES-DELETE: a long-press delete confirms, deletes and reloads in place; down to one it stays on the screen", async () => {
    const { morning, evening } = await twoSessions();
    await openDay();
    await holdCard("Morning");
    await expectDialog("Delete this session?", '"Morning" and its recorded data will be removed.');
    await pressDialogButton("Delete");
    await settle();
    expect(sessionIds()).toEqual([evening]);
    expect(sessionIds()).not.toContain(morning);
    expect(screen).toHavePathname(`/progress/day/${DAY}`);
    expect(screen.getByText("Evening")).toBeOnTheScreen();
    expect(screen.queryByText("Morning")).not.toBeOnTheScreen();
  });

  test("UI-DY06 R-DAY-3: at zero it shows 'No sessions on this day'", async () => {
    await twoSessions();
    await openDay();
    for (const title of ["Morning", "Evening"]) {
      await holdCard(title);
      await expectDialog("Delete this session?");
      await pressDialogButton("Delete");
      await settle();
    }
    expect(screen).toHavePathname(`/progress/day/${DAY}`);
    expect(screen.getByText("No sessions on this day")).toBeOnTheScreen();
  });

  test("UI-DY06 R-PLAN-DEFERRED R-SES-DELETE: deleting the last session of an archived plan through the card hard-deletes the plan", async () => {
    const archived = await newPlan("Gone");
    await trackSession(archived, { at: `${DAY}T08:00:00.000Z` });
    await deletePlan(archived);
    await trackSession(await newPlan("Kept"), { at: `${DAY}T09:00:00.000Z` });
    at(NOW);
    await openDay();
    await holdCard("Gone");
    await expectDialog("Delete this session?");
    await pressDialogButton("Delete");
    await settle();
    expect(sql("SELECT title FROM WorkoutPlan")).toEqual([{ title: "Kept" }]);
  });

  test("UI-DY06 R-DAY-3: cancelling the confirmation changes nothing", async () => {
    await twoSessions();
    await openDay();
    await holdCard("Morning");
    await expectDialog("Delete this session?");
    await pressDialogButton("Cancel");
    expect(sessionIds()).toHaveLength(2);
    expect(screen.getByText("Morning")).toBeOnTheScreen();
  });

  test("UI-DY07 R-DAY-2: a malformed date shows 'Could not load sessions' and the empty message", async () => {
    await renderApp("/progress/day/not-a-date");
    await expectDialog("Could not load sessions", 'Expected a date as YYYY-MM-DD, got "not-a-date"');
    await pressDialogButton("OK");
    expect(screen.getByText("No sessions on this day")).toBeOnTheScreen();
  });

  test("UI-DY08 R-DAY-4: Complete from the Resume card's hold dialog lists the session in place", async () => {
    await twoSessions();
    await trackSession(await newPlan("Running"), { at: `${DAY}T19:45:00.000Z`, end: null });
    at(NOW);
    await openDay();
    expect(screen.queryByText("Running")).not.toBeOnTheScreen();
    await fireEvent(screen.getByRole("button", { name: /^Resume Running/ }), "longPress");
    await expectDialog("In progress: Running");
    await pressDialogButton("Complete");
    await settle();
    expect(screen).toHavePathname(`/progress/day/${DAY}`);
    expect(screen.getByText("Running")).toBeOnTheScreen();
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
  });

  test("UI-DY08 R-DAY-4: Discard from the hold dialog leaves the list unchanged", async () => {
    await twoSessions();
    await trackSession(await newPlan("Running"), { at: `${DAY}T19:45:00.000Z`, end: null });
    at(NOW);
    await openDay();
    await fireEvent(screen.getByRole("button", { name: /^Resume Running/ }), "longPress");
    await expectDialog("In progress: Running");
    await pressDialogButton("Discard");
    await expectDialog("Discard this session?");
    await pressDialogButton("Discard");
    await settle();
    expect(screen.getAllByText(/^(Morning|Evening)$/)).toHaveLength(2);
    expect(screen.queryByText("Running")).not.toBeOnTheScreen();
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
  });

  test.failing("UI-DY09 KB-10 R-DAY-1 R-DAY-5: a deep link to a day with one session opens its detail, and Back lands on the calendar", async () => {
    const session = await trackSession(await newPlan(), { at: `${DAY}T08:00:00.000Z` });
    at(NOW);
    await renderApp(`/progress/day/${DAY}`);
    expect(screen).toHavePathname(`/progress/session/${session}`);
    await goBack();
    expect(screen).toHavePathname("/progress");
  });
});
