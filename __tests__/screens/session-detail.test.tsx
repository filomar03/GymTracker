import { act, fireEvent, screen, within } from "@testing-library/react-native";

import { Accent } from "@/constants/theme";
import { createPlan, deletePlan, modifyPlan } from "@/services/workout";

import { allowNaNBind, failOn, recordWrites, sql } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { dots, graphs, layoutGraphs, plotArea, tapPlot, tooltipValues } from "../../test/graph";
import {
  currentAlert,
  expectDialog,
  goBack,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
} from "../../test/render";
import { at } from "../../test/time";

const START = "2026-10-21T10:00:00.000Z";
const NOW = "2026-10-30T12:00:00.000Z";

/** The latest config of the session pager's gesture, so a test can run its real callbacks. */
let mockPager: { onActivate: () => void; onUpdate: (e: { translationX: number }) => void; onDeactivate: (e: { velocityX: number }) => void };

jest.mock("react-native-gesture-handler", () => {
  const actual = jest.requireActual("react-native-gesture-handler");
  const usePanGesture = (config: { activeOffsetX?: number[] } & typeof mockPager) => {
    if (config.activeOffsetX?.[1] === 15) mockPager = config;
    return actual.usePanGesture(config);
  };
  // A Proxy, as spreading would read the package's deprecated getters.
  return new Proxy(actual, { get: (target, key) => (key === "usePanGesture" ? usePanGesture : target[key]) });
});

const PLAN = () => planInput({ title: "Push", exercises: [ex("Bench", { sets: 1 }), ex("Row", { sets: 1 })] });

/** A session with one earlier one, so its graphs have two points. */
async function sessionWithHistory() {
  const plan = await createPlan(PLAN());
  await trackSession(plan, { at: "2026-10-14T10:00:00.000Z", sets: [[50], [40]] });
  const session = await trackSession(plan, { at: START, sets: [[{ reps: 8, weight: 60 }], [{ reps: 5, weight: 45 }]], feedback: ["good"] });
  at(NOW);
  return { plan, session };
}

const route = (session: number) => `/progress/session/${session}?startedAt=${START}`;
const pressTab = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));

describe("the header", () => {
  test("UI-SD01 R-SESS-5: the title link is in the accent colour and opens the view of the session's own version", async () => {
    const { plan, session } = await sessionWithHistory();
    await renderApp(route(session));
    expect(screen.getByRole("link")).toBeOnTheScreen();
    expect(screen.getByText("Push")).toHaveStyle({ color: Accent });
    await fireEvent.press(screen.getByRole("link"));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${plan}`);
    await goBack();
    expect(screen).toHavePathname(`/progress/session/${session}`);
  });

  test("UI-SD01 R-SESS-5 R-VIEW-3: an archived version's view can be reactivated from there", async () => {
    const { plan, session } = await sessionWithHistory();
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("Other")] }));
    await renderApp(route(session));
    await fireEvent.press(screen.getByRole("link"));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${plan}`);
    await pressButton("Reactivate");
    await expectDialog("Reactivate Push?");
    await pressDialogButton("Reactivate");
    await settle();
    expect(screen).toHavePathname(`/progress/session/${session}`);
    const active = sql<{ id: number; parent_id: number }>("SELECT id, parent_id FROM WorkoutPlan WHERE hidden = 0");
    expect(active).toHaveLength(1);
    expect(active[0].parent_id).toBe(clone);
  });

  test("UI-SD02 R-SESS-1: the date header shows the start date", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    expect(screen.getByText(/^Wed,? 21 Oct 2026$/)).toBeOnTheScreen();
  });
});

describe("the tabs", () => {
  test("UI-SD03 R-SESS-1: Replay and Graphs switch by tab tap", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    expect(screen.getByRole("tab", { name: "Replay" })).toBeSelected();
    await pressTab("Graphs");
    expect(screen.getByRole("tab", { name: "Graphs" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Replay" })).not.toBeSelected();
    await pressTab("Replay");
    expect(screen.getByRole("tab", { name: "Replay" })).toBeSelected();
  });

  test("UI-SD03 R-SESS-1 R-CMP-PAGER: a swipe selects the tab through the pager's index change", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await act(async () => {
      mockPager.onActivate();
      mockPager.onUpdate({ translationX: -600 });
      mockPager.onDeactivate({ velocityX: -2000 });
    });
    expect(screen.getByRole("tab", { name: "Graphs" })).toBeSelected();
  });

  test("UI-SD03 R-SESS-1: an unsaved Replay draft survives the switch", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await fireEvent.press(screen.getByLabelText("Edit"));
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "99");
    await pressTab("Graphs");
    await pressTab("Replay");
    expect(screen.getByLabelText("Reps for set 1 of Bench").props.value).toBe("99");
    expect(sessionSets(session)[0][2]).toBe(8);
  });
});

describe("Replay", () => {
  test("UI-SD04 R-SESS-4: edit and save write only the changed values, and the view re-renders from the database", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await fireEvent.press(screen.getByLabelText("Edit"));
    await fireEvent.changeText(screen.getByLabelText("Weight for set 1 of Row"), "47.5");
    await fireEvent.changeText(screen.getByLabelText("Feedback for Row"), "better");
    const log = recordWrites();
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(log.writes()).toEqual([
      expect.objectContaining({ table: "SessionSet", operation: "UPDATE", changed: ["weight"] }),
      expect.objectContaining({ table: "SessionExercise", operation: "UPDATE", changed: ["feedback"] }),
    ]);
    expect(await screen.findByText("Set 1 · 5 reps · 47.5 kg")).toBeOnTheScreen();
    expect(screen.getByText("better")).toBeOnTheScreen();
    expect(sessionFeedback(session)).toEqual(["good", "better"]);
  });

  test("UI-SD05 R-SESS-1 R-SESS-4: after a Replay save, the still-mounted Graphs tab shows the new weight in its tooltip", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await pressTab("Graphs");
    await layoutGraphs();
    await tapPlot(400, 0);
    expect(tooltipValues(graphs()[0])).toEqual(["60 kg", "60 kg"]);

    await pressTab("Replay");
    await fireEvent.press(screen.getByLabelText("Edit"));
    await fireEvent.changeText(screen.getByLabelText("Weight for set 1 of Bench"), "72.5");
    await fireEvent.press(screen.getByLabelText("Save"));
    await pressTab("Graphs");
    expect(tooltipValues(graphs()[0])).toEqual(["72.5 kg", "72.5 kg"]);
  });

  test("UI-SD09 SG-6 R-SESS-4: saving two changes with a failure on the second write leaves the first written and shows the error", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await fireEvent.press(screen.getByLabelText("Edit"));
    await fireEvent.changeText(screen.getByLabelText("Weight for set 1 of Bench"), "61");
    await fireEvent.changeText(screen.getByLabelText("Weight for set 1 of Row"), "46");
    const restore = failOn("SessionSet", "UPDATE", "NEW.weight = 46");
    await fireEvent.press(screen.getByLabelText("Save"));
    await expectDialog("Could not save session", "injected");
    await pressDialogButton("OK");
    restore();
    expect(sessionSets(session).map(([, , , weight]) => weight)).toEqual([61, 45]);
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();
  });
});

describe("delete", () => {
  async function confirmDelete() {
    await pressButton("Delete");
    const alert = await expectDialog("Delete this session?", '"Push" and its recorded data will be removed.');
    return alert;
  }

  test("UI-SD06 R-SESS-6: Delete asks with a destructive button, and confirming deletes and shows the calendar", async () => {
    const { session } = await sessionWithHistory();
    await renderApp("/progress");
    await pressButton("Previous month");
    await pressButton("Next month");
    await pressButton("Wednesday 21 October");
    const alert = await confirmDelete();
    expect(within(alert).getByLabelText("Delete")).toBeOnTheScreen();
    await pressDialogButton("Delete");
    await settle();
    expect(sql("SELECT id FROM Session WHERE id = ?", [session])).toEqual([]);
    expect(screen).toHavePathname("/progress");
  });

  test("UI-SD06 R-SESS-6: opened from a day screen, deleting shows the calendar, the day screen gone too", async () => {
    const plan = await createPlan(PLAN());
    await trackSession(plan, { at: "2026-10-21T08:00:00.000Z" });
    await trackSession(plan, { at: START });
    at(NOW);
    await renderApp("/progress");
    await pressButton("Wednesday 21 October");
    await fireEvent.press(screen.getAllByText("Push")[0]);
    await settle();
    await confirmDelete();
    await pressDialogButton("Delete");
    await settle();
    expect(screen).toHavePathname("/progress");
    expect(screen.getByLabelText("Wednesday 21 October")).toBeOnTheScreen();
  });

  test("UI-SD06 R-SESS-6: Cancel changes nothing", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await confirmDelete();
    await pressDialogButton("Cancel");
    expect(sql("SELECT id FROM Session WHERE id = ?", [session])).toHaveLength(1);
    expect(screen).toHavePathname(`/progress/session/${session}`);
  });

  test("UI-SD06 R-SESS-6: a failed delete shows the error and stays", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    const restore = failOn("Session", "DELETE");
    await confirmDelete();
    await pressDialogButton("Delete");
    await expectDialog("Could not delete session", "injected");
    await pressDialogButton("OK");
    restore();
    expect(screen).toHavePathname(`/progress/session/${session}`);
    expect(sql("SELECT id FROM Session WHERE id = ?", [session])).toHaveLength(1);
    expect(currentAlert()).toBeNull();
  });

  test("UI-SD07 R-PLAN-DEFERRED R-SES-DELETE: deleting the last session of an archived plan hard-deletes the plan", async () => {
    const plan = await createPlan(PLAN());
    const session = await trackSession(plan, { at: START });
    await deletePlan(plan);
    at(NOW);
    await renderApp("/progress");
    await pressButton("Previous month");
    await pressButton("Next month");
    await pressButton("Wednesday 21 October");
    expect(screen).toHavePathname(`/progress/session/${session}`);
    await confirmDelete();
    await pressDialogButton("Delete");
    await settle();
    expect(sql("SELECT id FROM WorkoutPlan")).toEqual([]);
  });
});

describe("what the route opens", () => {
  test("UI-SD08 R-SESS-1: a missing id shows 'Session not found'", async () => {
    await renderApp("/progress/session/999");
    expect(await screen.findByText("Session not found")).toBeOnTheScreen();
  });

  test("UI-SD08 SG-11 R-SESS-1: an id of abc shows 'Session not found'", async () => {
    allowNaNBind();
    await renderApp("/progress/session/abc");
    expect(await screen.findByText("Session not found")).toBeOnTheScreen();
  });

  test.failing("UI-SD10 KB-11 R-PROG-2b: a deep link to the in-progress session must not show it", async () => {
    const plan = await createPlan(PLAN());
    const session = await trackSession(plan, { at: START, end: null });
    at(NOW);
    await renderApp(route(session));
    expect(screen.queryByLabelText("Edit")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Delete")).not.toBeOnTheScreen();
  });

  test("UI-SD11 SG-9 R-SESS-1: a route without startedAt shows no date and no current dots", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(`/progress/session/${session}`);
    await pressTab("Graphs");
    await layoutGraphs();
    expect(plotArea()).toBeOnTheScreen();
    expect(screen.queryByText(/21 Oct 2026/)).not.toBeOnTheScreen();
    expect(dots()).toEqual([]);
  });

  test("UI-SD11 SG-9 R-CMP-GRAPH-4: with startedAt, the opened session's dots are drawn", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await pressTab("Graphs");
    await layoutGraphs();
    expect(dots().length).toBeGreaterThan(0);
  });
});
