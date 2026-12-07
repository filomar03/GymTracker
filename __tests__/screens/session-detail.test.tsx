import { act, fireEvent, screen, within } from "@testing-library/react-native";

import { KEYBOARD_GAP } from "@/components/keyboard-scroll-view";
import { Accent } from "@/constants/theme";
import { AFTER_TRANSITION_FALLBACK_MS } from "@/hooks/use-after-transition";
import { formatTimeOfDay } from "@/utils/date";
import * as trackingService from "@/services/tracking";
import { getDaySessions, getSessionDays, getSessionReplay } from "@/services/tracking";
import { createPlan, deletePlan, modifyPlan } from "@/services/workout";

import { allowNaNBind, failOn, recordWrites, snapshotDb, sql } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { dots, graphs, layoutGraphs, plotArea, tapPlot, tooltipValues } from "../../test/graph";
import {
  advance,
  currentAlert,
  expectDialog,
  findHosts,
  goBack,
  keyboardScrollViewOf,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
  toastText,
} from "../../test/render";
import { pickDateTime } from "../../test/pickers";
import { at, withTimeZone } from "../../test/time";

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

const route = (session: number) => `/progress/session/${session}`;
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

  test("UI-SD02 R-SESS-7: the date header shows the start date", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    expect(screen.getByText(/^Wed,? 21 Oct 2026 · 10:00 · 60 min$/)).toBeOnTheScreen();
  });

  test("UI-SD18 R-SESS-7 R-DB-TIME: the header shows the local start time and the duration beside the date", async () => {
    await withTimeZone("Europe/Rome", async () => {
      const plan = await createPlan(PLAN());
      const session = await trackSession(plan, { at: "2026-10-29T13:32:00.000Z", end: "2026-10-29T14:17:00.000Z" });
      at(NOW);
      await renderApp(route(session));
      expect(screen.getByText(/^Thu,? 29 Oct 2026 · 14:32 · 45 min$/)).toBeOnTheScreen();
    });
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

describe("building Graphs late", () => {
  /** Opens the session from its calendar day, leaving the push unfinished: no time passes. */
  async function openFromCalendar() {
    const { session } = await sessionWithHistory();
    await renderApp("/progress");
    await fireEvent.press(screen.getByLabelText("Wednesday 21 October"));
    expect(screen).toHavePathname(route(session));
    expect(screen.getByRole("tab", { name: "Replay" })).toBeSelected();
  }

  /** Whether the Graphs view is built (it is mounted off screen even while Replay shows). */
  const graphsBuilt = () => screen.queryByText("Period") !== null;

  /** Tells the session screen its push has ended, as the native stack does. */
  async function endTransition() {
    const stackScreens = findHosts((_props, node) => node.type === "RNSScreen" && node.parent?.type === "RNSScreenStack");
    await act(async () => {
      stackScreens[stackScreens.length - 1].props.onAppear({ nativeEvent: {} });
    });
  }

  test("UI-SD29 R-SESS-3: Graphs is not built while the session slides in, and is built when the push ends", async () => {
    await openFromCalendar();
    expect(screen.getByText("Set 1 · 8 reps · 60 kg")).toBeOnTheScreen();
    expect(graphsBuilt()).toBe(false);
    await endTransition();
    expect(graphsBuilt()).toBe(true);
    await pressTab("Graphs");
    await layoutGraphs();
    expect(graphs()).toHaveLength(2);
  });

  test("UI-SD29 R-SESS-3: with no end reported, Graphs is built after the fallback, and not before", async () => {
    await openFromCalendar();
    await advance(AFTER_TRANSITION_FALLBACK_MS - 1);
    expect(graphsBuilt()).toBe(false);
    await advance(1);
    expect(graphsBuilt()).toBe(true);
  });

  test("UI-SD30 R-SESS-3: the Graphs tab chosen while the session slides in builds it at once, and it stays built", async () => {
    await openFromCalendar();
    await pressTab("Graphs");
    expect(graphsBuilt()).toBe(true);
    await pressTab("Replay");
    expect(graphsBuilt()).toBe(true);
  });
});

describe("loading before the first frame", () => {
  test("UI-SD31 R-SESS-1: opening from the calendar reads the session once, and each return reads it once more", async () => {
    const { session, plan } = await sessionWithHistory();
    await renderApp("/progress");
    const reads = jest.spyOn(trackingService, "getSessionReplay");
    await fireEvent.press(screen.getByLabelText("Wednesday 21 October"));
    expect(screen.getByText("Set 1 · 8 reps · 60 kg")).toBeOnTheScreen();
    await settle();
    expect(reads.mock.calls).toEqual([[session]]);
    await fireEvent.press(screen.getByRole("link", { name: "Push" }));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${plan}`);
    await goBack();
    expect(reads.mock.calls).toEqual([[session], [session]]);
  });

  test("UI-SD31 R-SESS-1: a read that fails on opening shows 'Could not load session' once", async () => {
    await sessionWithHistory();
    await renderApp("/progress");
    const reads = jest.spyOn(trackingService, "getSessionReplay").mockImplementation(() => {
      throw new Error("injected");
    });
    await fireEvent.press(screen.getByLabelText("Wednesday 21 October"));
    await settle();
    await expectDialog("Could not load session", "injected");
    await pressDialogButton("OK");
    await settle();
    expect(currentAlert()).toBeNull();
    expect(reads).toHaveBeenCalledTimes(1);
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

describe("editing the dates", () => {
  /** The session's stored instants. */
  const stored = (session: number) =>
    sql<{ started_at: string; ended_at: string }>("SELECT started_at, ended_at FROM Session WHERE id = ?", [session])[0];

  /** Picks `iso` in the "Started" or "Ended" field. */
  const pick = (label: "Started" | "Ended", iso: string) => pickDateTime(label, new Date(iso));

  const edit = () => fireEvent.press(screen.getByLabelText("Edit"));
  const save = () => fireEvent.press(screen.getByLabelText("Save"));

  test("UI-SD12 R-SESS-4 R-SES-DAY: saved dates move the session on the header, the calendar and the day reads", async () => {
    const { session } = await sessionWithHistory();
    await renderApp("/progress");
    await pressButton("Wednesday 21 October");
    expect(screen).toHavePathname(`/progress/session/${session}`);
    await edit();
    await pick("Started", "2026-10-20T18:00:00.000Z");
    await pick("Ended", "2026-10-20T19:15:00.000Z");
    await save();

    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
    expect(screen.getByText(/^Tue,? 20 Oct 2026 · 18:00 · 75 min$/)).toBeOnTheScreen();
    expect(stored(session)).toEqual({ started_at: "2026-10-20T18:00:00.000Z", ended_at: "2026-10-20T19:15:00.000Z" });
    expect(getDaySessions("2026-10-20").map((entry) => entry.id)).toEqual([session]);
    expect(getDaySessions("2026-10-21")).toEqual([]);

    await goBack();
    expect(screen).toHavePathname("/progress");
    expect(getSessionDays(2026, 10)).toEqual(["2026-10-14", "2026-10-20"]);
    expect(screen.queryByLabelText("Wednesday 21 October")).not.toBeOnTheScreen();
    await pressButton("Tuesday 20 October");
    expect(screen).toHavePathname(`/progress/session/${session}`);
    expect(screen.getByText(/^Tue,? 20 Oct 2026 · 18:00 · 75 min$/)).toBeOnTheScreen();
    await edit();
    expect(screen.getByLabelText("Started date")).toHaveTextContent("20 October 2026");
    expect(screen.getByLabelText("Started time")).toHaveTextContent("18:00");
    expect(screen.getByLabelText("Ended time")).toHaveTextContent("19:15");
  });

  test("UI-SD19 R-SESS-7 R-SESS-4: the header follows a Replay end edit", async () => {
    const plan = await createPlan(PLAN());
    const session = await trackSession(plan, { at: START, end: "2026-10-21T10:45:00.000Z" });
    at(NOW);
    await renderApp(route(session));
    expect(screen.getByText(/^Wed,? 21 Oct 2026 · 10:00 · 45 min$/)).toBeOnTheScreen();
    await edit();
    await pick("Ended", "2026-10-21T11:00:00.000Z");
    await save();
    expect(screen.getByText(/^Wed,? 21 Oct 2026 · 10:00 · 60 min$/)).toBeOnTheScreen();
    expect(screen.queryByText(/ 45 min$/)).not.toBeOnTheScreen();
  });

  test("UI-SD13 R-SESS-3 R-CMP-GRAPH-4: after moving the start, the still-mounted Graphs tab keeps the opened session's dots", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await edit();
    await pick("Started", "2026-10-16T09:00:00.000Z");
    await pick("Ended", "2026-10-16T10:00:00.000Z");
    await save();
    expect(stored(session).started_at).toBe("2026-10-16T09:00:00.000Z");
    await pressTab("Graphs");
    await layoutGraphs();
    expect(dots().length).toBeGreaterThan(0);
  });

  test.each([
    ["an end before the start", "Ended", "2026-10-21T09:00:00.000Z", "A session cannot end before it started."],
    ["a start after the end", "Started", "2026-10-21T12:00:00.000Z", "A session cannot end before it started."],
    ["a future end", "Ended", "2026-10-30T13:00:00.000Z", "The end cannot be in the future."],
  ] as const)("UI-SD14 R-SESS-4: %s writes nothing, shows the reason as a toast and stays in edit mode", async (_case, field, iso, reason) => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await edit();
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "99");
    await pick(field, iso);
    const before = snapshotDb();
    const log = recordWrites();
    await save();
    expect(log.writes()).toEqual([]);
    expect(snapshotDb()).toEqual(before);
    expect(toastText()).toBe(reason);
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();
    expect(screen.getByLabelText("Reps for set 1 of Bench").props.value).toBe("99");
    expect(screen.getByLabelText(`${field} time`)).toHaveTextContent(formatTimeOfDay(iso));
  });

  test("UI-SD15 R-SESS-4: editing only reps leaves the stored start and end exactly as they were", async () => {
    const plan = await createPlan(PLAN());
    const session = await trackSession(plan, { at: "2026-10-21T10:00:12.345Z", end: "2026-10-21T11:02:33.456Z" });
    at(NOW);
    await renderApp(route(session));
    await edit();
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "9");
    const log = recordWrites();
    await save();
    expect(log.writes()).toEqual([expect.objectContaining({ table: "SessionSet", operation: "UPDATE" })]);
    expect(stored(session)).toEqual({ started_at: "2026-10-21T10:00:12.345Z", ended_at: "2026-10-21T11:02:33.456Z" });
    expect(getSessionReplay(session)).toMatchObject({
      startedAt: "2026-10-21T10:00:12.345Z",
      endedAt: "2026-10-21T11:02:33.456Z",
    });
  });

  test("UI-SD15 R-SESS-4: re-picking the stored minute, even after another one, writes nothing", async () => {
    const plan = await createPlan(PLAN());
    const session = await trackSession(plan, { at: "2026-10-21T10:00:12.345Z", end: "2026-10-21T11:02:33.456Z" });
    at(NOW);
    await renderApp(route(session));
    await edit();
    await pick("Ended", "2026-10-21T11:30:00.000Z");
    await pick("Ended", "2026-10-21T11:02:00.000Z");
    const log = recordWrites();
    await save();
    expect(log.writes()).toEqual([]);
    expect(stored(session).ended_at).toBe("2026-10-21T11:02:33.456Z");
  });

  test("UI-SD16 R-SESS-4: Cancel drops a picked date", async () => {
    const { session } = await sessionWithHistory();
    const before = stored(session);
    await renderApp(route(session));
    await edit();
    await pick("Started", "2026-10-20T10:00:00.000Z");
    await fireEvent.press(screen.getByLabelText("Cancel"));
    expect(stored(session)).toEqual(before);
    expect(screen.getByText(/^Wed,? 21 Oct 2026 · 10:00 · 60 min$/)).toBeOnTheScreen();
    await edit();
    expect(screen.getByLabelText("Started date")).toHaveTextContent("21 October 2026");
    expect(screen.getByLabelText("Started time")).toHaveTextContent("10:00");
  });

  test("UI-SD17 R-SESS-4: a date write that fails shows the error, keeps the draft and writes no set", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    await edit();
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "99");
    await pick("Started", "2026-10-21T09:00:00.000Z");
    const restore = failOn("Session", "UPDATE");
    await save();
    await expectDialog("Could not save session", "injected");
    await pressDialogButton("OK");
    restore();
    expect(stored(session).started_at).toBe(START);
    expect(sessionSets(session)[0][2]).toBe(8);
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

  test("UI-SD10 R-PROG-2b: a deep link to the in-progress session shows 'Session not found', with no actions", async () => {
    const plan = await createPlan(PLAN());
    const session = await trackSession(plan, { at: START, end: null });
    at(NOW);
    await renderApp(route(session));
    expect(await screen.findByText("Session not found")).toBeOnTheScreen();
    expect(screen.queryByRole("tab")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Edit")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Delete")).not.toBeOnTheScreen();
  });

  test("UI-SD11 R-SESS-1 R-CMP-GRAPH-4: the route alone gives the date and the opened session's dots", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(`/progress/session/${session}`);
    await pressTab("Graphs");
    await layoutGraphs();
    expect(plotArea()).toBeOnTheScreen();
    expect(screen.getByText(/21 Oct 2026/)).toBeOnTheScreen();
    expect(dots().length).toBeGreaterThan(0);
  });
});

describe("the session in progress, opened from the Resume card", () => {
  const LIVE_START = "2026-11-12T18:05:00.000Z";
  const LIVE_NOW = "2026-11-12T19:00:00.000Z";

  /** A session in progress with Bench's set stored (8 × 60) and Row's not yet. */
  async function inProgress() {
    const plan = await createPlan(PLAN());
    await trackSession(plan, { at: "2026-10-14T10:00:00.000Z", sets: [[50], [40]] });
    const session = await trackSession(plan, { at: LIVE_START, sets: [[{ reps: 8, weight: 60 }]], end: null });
    at(LIVE_NOW);
    return session;
  }

  const fromResume = (session: number) => `${route(session)}?from=resume`;
  const stored = (session: number) =>
    sql<{ started_at: string; ended_at: string | null }>("SELECT started_at, ended_at FROM Session WHERE id = ?", [session])[0];
  const edit = () => fireEvent.press(screen.getByLabelText("Edit"));
  const save = () => fireEvent.press(screen.getByLabelText("Save"));

  test("UI-SD23 R-SESS-7: the header shows 'In progress' in place of the duration", async () => {
    const session = await inProgress();
    await renderApp(fromResume(session));
    expect(screen.getByText(/^Thu,? 12 Nov 2026 · 18:05 · In progress$/)).toBeOnTheScreen();
    expect(screen.queryByText(/ min$/)).not.toBeOnTheScreen();
  });

  test("UI-SD24 R-SESS-6 R-SESS-4: the app bar offers Edit and no Delete; Edit, Save and Cancel still work", async () => {
    const session = await inProgress();
    await renderApp(fromResume(session));
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Delete")).not.toBeOnTheScreen();

    await edit();
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "5");
    await fireEvent.press(screen.getByLabelText("Cancel"));
    expect(sessionSets(session)[0][2]).toBe(8);

    await edit();
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "6");
    await save();
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Delete")).not.toBeOnTheScreen();
    expect(sessionSets(session)).toEqual([[1, 1, 6, 60]]);
    expect(stored(session)).toEqual({ started_at: LIVE_START, ended_at: null });
  });

  test("UI-SD25 R-SESS-3 R-SESS-1: Graphs shows only the placeholder, and an unsaved Replay edit survives the switch", async () => {
    const session = await inProgress();
    await renderApp(fromResume(session));
    await edit();
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "7");
    await pressTab("Graphs");
    expect(screen.getByText("Graphs are available once the session is complete")).toBeOnTheScreen();
    expect(screen.queryByText("Exercise match")).not.toBeOnTheScreen();
    expect(screen.queryByText("Period")).not.toBeOnTheScreen();
    expect(graphs()).toHaveLength(0);
    await pressTab("Replay");
    expect(screen.getByLabelText("Reps for set 1 of Bench").props.value).toBe("7");
  });

  test("UI-SD26 R-SESS-4 R-SES-RECORD: a new start is saved and shown, the session stays in progress; a future start writes nothing", async () => {
    const session = await inProgress();
    await renderApp(fromResume(session));
    await edit();
    expect(screen.getByLabelText("Started time")).toHaveTextContent("18:05");
    expect(screen.queryByLabelText("Ended date")).not.toBeOnTheScreen();

    await pickDateTime("Started", new Date("2026-11-12T19:30:00.000Z"));
    const before = snapshotDb();
    await save();
    expect(toastText()).toBe("The start cannot be in the future.");
    expect(snapshotDb()).toEqual(before);
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();

    await pickDateTime("Started", new Date("2026-11-12T17:50:00.000Z"));
    await save();
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
    expect(screen.getByText(/^Thu,? 12 Nov 2026 · 17:50 · In progress$/)).toBeOnTheScreen();
    expect(stored(session)).toEqual({ started_at: "2026-11-12T17:50:00.000Z", ended_at: null });
  });
});

describe("skipped sets", () => {
  test("UI-SD27 R-SESS-2 R-SESS-4: a set stored with 0 reps reads 'Skipped'; corrected to 6 reps in Edit it reads as a normal set", async () => {
    const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2 })] }));
    const session = await trackSession(plan, { at: START, sets: [[{ reps: 8, weight: 60 }, { reps: 0, weight: 60 }]] });
    at(NOW);
    await renderApp(route(session));
    expect(screen.getByText("Set 1 · 8 reps · 60 kg")).toBeOnTheScreen();
    expect(screen.getByText("Set 2 · Skipped")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Edit"));
    await fireEvent.changeText(screen.getByLabelText("Reps for set 2 of Bench"), "6");
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(screen.getByText("Set 2 · 6 reps · 60 kg")).toBeOnTheScreen();
    expect(screen.queryByText("Set 2 · Skipped")).not.toBeOnTheScreen();
    expect(sessionSets(session)[1]).toEqual([1, 2, 6, 60]);
  });
});

describe("the keyboard", () => {
  test("UI-SD28 R-KBD-1 R-SESS-4: Replay scrolls in the shared keyboard-aware view, and Edit and Save still work", async () => {
    const { session } = await sessionWithHistory();
    await renderApp(route(session));
    const view = keyboardScrollViewOf(screen.getByText("Set 1 · 8 reps · 60 kg"));
    expect(view.props.bottomOffset).toBe(KEYBOARD_GAP);
    expect(view.props.keyboardShouldPersistTaps).toBe("handled");
    await fireEvent.press(screen.getByLabelText("Edit"));
    await fireEvent.changeText(screen.getByLabelText("Feedback for Row"), "steady");
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(sessionFeedback(session)).toEqual(["good", "steady"]);
  });
});
