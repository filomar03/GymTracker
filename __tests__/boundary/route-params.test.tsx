import { screen } from "@testing-library/react-native";

import { createPlan } from "@/services/workout";

import { allowNaNBind, assertNoUnexpectedNaNBind, resetNaNBinds, snapshotDb } from "../../test/db";
import { planInput, trackSession } from "../../test/factories";
import { expectDialog, findHosts, pressDialogButton, renderApp } from "../../test/render";

const START = "2026-10-21T10:00:00.000Z";

const dots = () => findHosts((_props, node) => node.type === "Circle");

describe("route parameters", () => {
  test.each([
    ["/workouts/view/abc", "Plan not found"],
    ["/workouts/edit/abc", "This plan can't be edited"],
    ["/workouts/tracking/abc", "No session in progress for this plan"],
    ["/progress/session/abc", "Session not found"],
  ])("B-17 SG-11: %s shows %j and writes nothing", async (url, message) => {
    allowNaNBind();
    await createPlan(planInput());
    const before = snapshotDb();
    await renderApp(url);
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(snapshotDb()).toEqual(before);
  });

  test.each(["%207", "7.0", "0x7", "7e0"])("B-18 SG-11: the id %s opens plan 7", async (id) => {
    for (let n = 1; n <= 7; n++) await createPlan(planInput({ title: `Plan ${n}` }));
    await renderApp(`/workouts/view/${id}`);
    expect(await screen.findByText("Plan 7")).toBeOnTheScreen();
  });

  test("B-19 R-DAY-2: a malformed day shows 'Could not load sessions' and the empty message", async () => {
    await renderApp("/progress/day/abc");
    await expectDialog("Could not load sessions", 'Expected a date as YYYY-MM-DD, got "abc"');
    await pressDialogButton("OK");
    expect(await screen.findByText("No sessions on this day")).toBeOnTheScreen();
  });

  test("B-19 R-DAY-2: a day that does not exist shows the empty message", async () => {
    await renderApp("/progress/day/2026-02-30");
    expect(await screen.findByText("No sessions on this day")).toBeOnTheScreen();
  });

  /** A completed session with a sibling, so its graph has points. */
  async function sessionWithGraph() {
    const plan = await createPlan(planInput());
    await trackSession(plan, { at: "2026-10-14T10:00:00.000Z", sets: [[50]] });
    return trackSession(plan, { at: START, sets: [[60]] });
  }

  test("B-20 SG-9: a session route without startedAt shows no date header and no current-session dots", async () => {
    const session = await sessionWithGraph();
    await renderApp(`/progress/session/${session}`);
    expect(await screen.findByText("Replay")).toBeOnTheScreen();
    expect(screen.queryByText(/Oct 2026/)).not.toBeOnTheScreen();
    expect(dots()).toEqual([]);
  });

  test("B-20 SG-9: a wrong startedAt shows the wrong date", async () => {
    const session = await sessionWithGraph();
    await renderApp(`/progress/session/${session}?startedAt=2020-01-02T10:00:00.000Z`);
    expect(await screen.findByText(/2 Jan 2020/)).toBeOnTheScreen();
    expect(screen.queryByText(/21 Oct 2026/)).not.toBeOnTheScreen();
  });

  test("B-21: the strict-bind guard is active for a UI test, naming what the screen sent", async () => {
    await renderApp("/workouts/view/abc");
    expect(await screen.findByText("Plan not found")).toBeOnTheScreen();
    expect(() => assertNoUnexpectedNaNBind()).toThrow(/NaN was bound as NULL: parameter 0 of "SELECT \* FROM WorkoutPlan WHERE id = \?"/);
    resetNaNBinds();
  });
});
