import { cleanup, fireEvent, screen } from "@testing-library/react-native";

import { GraphsView } from "@/components/graphs-view";
import { getSessionReplay } from "@/services/tracking";
import { createPlan, modifyPlan } from "@/services/workout";

import { ex, planInput, trackSession } from "../../test/factories";
import {
  cutLines,
  edgeLabels,
  graphs,
  layoutGraphs,
  plottedCount,
  tapPlot,
  tooltips,
} from "../../test/graph";
import { findHosts, renderWithDialogs } from "../../test/render";
import { at } from "../../test/time";

const ONE_SET = (name = "Bench", reps = 8) => ex(name, { sets: 1, reps });
const plan = (...names: string[]) => planInput({ title: "P", exercises: names.map((name) => ONE_SET(name)) });

async function renderGraphs(session: number, startedAt?: string) {
  const replay = await getSessionReplay(session);
  await renderWithDialogs(<GraphsView replay={replay!} startedAt={startedAt} />);
  await layoutGraphs();
}

const chip = (name: string) => screen.getByRole("radio", { name });
const pressChip = async (name: string) => {
  await fireEvent.press(chip(name));
  await layoutGraphs();
};
const toggle = () => screen.getByRole("switch", { name: "Include other versions" });
/** Presses the toggle if it is not already `on`, as a user would. */
const setSwitch = async (on: boolean) => {
  if (toggle().props.accessibilityState?.checked !== on) await fireEvent.press(toggle());
  await layoutGraphs();
};

const iso = (date: string, hour = 10) => `${date}T${String(hour).padStart(2, "0")}:00:00.000Z`;

/** Plain sessions of `planId`, with the weight `index + 50` so each is distinct. */
async function sessionsOn(planId: number, dates: string[]): Promise<number[]> {
  const ids: number[] = [];
  for (const [index, date] of dates.entries()) {
    ids.push(await trackSession(planId, { at: iso(date), sets: [[50 + index]] }));
  }
  return ids;
}

describe("the list of graphs", () => {
  test("C-GV01 R-SESS-3: one card per exercise in plan order", async () => {
    const id = await createPlan(plan("Squat", "Bench", "Row"));
    const [session] = await sessionsOn(id, ["2026-01-01", "2026-01-08"]);
    await renderGraphs(session, iso("2026-01-01"));
    expect(screen.getAllByText(/^(Squat|Bench|Row)$/).map((node) => node.children.join(""))).toEqual(["Squat", "Bench", "Row"]);
    expect(graphs()).toHaveLength(3);
  });
});

describe("Include other versions", () => {
  async function twoVersions() {
    const v1 = await createPlan(plan("Bench"));
    await sessionsOn(v1, ["2026-01-01", "2026-01-08"]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    const [opened] = await sessionsOn(v2, ["2026-01-15", "2026-01-22"]);
    return { opened, start: iso("2026-01-15") };
  }

  test("C-GV02 R-SESS-3: the switch is on at mount and plots the whole chain", async () => {
    const { opened, start } = await twoVersions();
    await renderGraphs(opened, start);
    expect(toggle()).toBeChecked();
    expect(plottedCount(graphs()[0])).toBe(4);
  });

  test("C-GV02 R-SESS-3: off plots only the own version", async () => {
    const { opened, start } = await twoVersions();
    await renderGraphs(opened, start);
    await setSwitch(false);
    expect(plottedCount(graphs()[0])).toBe(2);
    await setSwitch(true);
    expect(plottedCount(graphs()[0])).toBe(4);
  });

  test("C-GV02 R-SESS-3: 'No recorded weights on this version in this period' with the switch off and only other versions in the window", async () => {
    const v1 = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(v1, ["2025-10-01"]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    await sessionsOn(v2, ["2026-05-01", "2026-06-01"]);
    // The URL's start decides the window (SG-9), so this graph's window holds none of v1's sessions.
    await renderGraphs(opened, iso("2026-06-02"));
    expect(plottedCount(graphs()[0])).toBe(2);
    await setSwitch(false);
    expect(screen.getByText("No recorded weights on this version in this period")).toBeOnTheScreen();
    expect(graphs()).toEqual([]);
  });

  test("C-GV02 R-SES-HAS-HISTORY: 'No recorded weights yet' when the chain has no sets of the exercise", async () => {
    const id = await createPlan(plan("Bench"));
    const session = await trackSession(id, { at: iso("2026-01-01"), end: null });
    await renderGraphs(session, iso("2026-01-01"));
    expect(screen.getByText("No recorded weights yet")).toBeOnTheScreen();
    await setSwitch(false);
    expect(screen.getByText("No recorded weights yet")).toBeOnTheScreen();
  });
});

describe("tooltips across graphs", () => {
  async function twoGraphs() {
    const id = await createPlan(plan("Bench", "Row"));
    const [opened] = await sessionsOn(id, ["2026-01-01", "2026-01-08", "2026-01-15"]);
    await renderGraphs(opened, iso("2026-01-01"));
    await tapPlot(0, 0);
    await tapPlot(400, 1);
  }

  const openCounts = () => graphs().map((graph) => tooltips(graph).length);

  test("C-GV03 R-CMP-GRAPH-8: several graphs can have tooltips open at once", async () => {
    await twoGraphs();
    expect(openCounts()).toEqual([2, 2]);
  });

  test("C-GV03 R-CMP-GRAPH-8: tapping a card outside its plot area closes only that graph's", async () => {
    await twoGraphs();
    await fireEvent.press(screen.getByText("Row"));
    expect(openCounts()).toEqual([2, 0]);
  });

  test("C-GV03 R-SESS-3: tapping the list outside every card closes all", async () => {
    await twoGraphs();
    const [list] = findHosts((props) => props.accessible === false && typeof props.onClick === "function");
    await fireEvent.press(list);
    expect(openCounts()).toEqual([0, 0]);
  });

  test("C-GV04 R-SESS-3: toggling the switch closes every graph's tooltips", async () => {
    await twoGraphs();
    await setSwitch(false);
    expect(openCounts()).toEqual([0, 0]);
  });
});

describe("Period", () => {
  const OPENED = "2026-07-15";

  test("C-GV05 R-SESS-3: it shows 1, 2, 3, 6 and 12 mo with 6 mo selected, and a remount goes back to 6 mo", async () => {
    const id = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(id, [OPENED, "2026-07-20"]);
    await renderGraphs(opened, iso(OPENED));
    const chips = screen.getAllByRole("radio").map((node) => node.props.accessibilityState.checked);
    expect(screen.getByLabelText("Period")).toHaveProp("accessibilityRole", "radiogroup");
    expect(chips.slice(0, 5)).toEqual([false, false, false, true, false]);
    for (const name of ["1 mo", "2 mo", "3 mo", "6 mo", "12 mo"]) expect(chip(name)).toBeOnTheScreen();
    await pressChip("1 mo");
    expect(chip("1 mo")).toBeChecked();
    await cleanup();
    await renderGraphs(opened, iso(OPENED));
    expect(chip("6 mo")).toBeChecked();
  });

  test("C-GV05 R-SESS-3: the window is exactly the period wide, both ends included, by local day", async () => {
    const id = await createPlan(plan("Bench"));
    const ids = await sessionsOn(id, ["2026-06-14", "2026-06-15", OPENED]);
    await renderGraphs(ids[2], iso(OPENED));
    expect(plottedCount(graphs()[0])).toBe(3);
    await pressChip("1 mo");
    expect(plottedCount(graphs()[0])).toBe(2);
    expect(edgeLabels()).toEqual(["15 Jun", "15 Jul"]);
  });

  test("C-GV05 R-SESS-3: 6 mo leaves out the day before the window and keeps its first day", async () => {
    const id = await createPlan(plan("Bench"));
    const ids = await sessionsOn(id, ["2026-01-14", "2026-01-15", OPENED]);
    await renderGraphs(ids[2], iso(OPENED));
    expect(edgeLabels()).toEqual(["15 Jan", "15 Jul"]);
  });

  test("C-GV05 R-SES-LATEST-IN-WINDOW: the window ends on the latest session at most half the period later", async () => {
    const id = await createPlan(plan("Bench"));
    const ids = await sessionsOn(id, ["2026-04-09", "2026-04-10", OPENED, "2026-10-10", "2026-10-20"]);
    await renderGraphs(ids[2], iso(OPENED));
    expect(edgeLabels()).toEqual(["10 Apr", "10 Oct"]);
    expect(plottedCount(graphs()[0])).toBe(3);
  });

  test("C-GV05 R-SES-LATEST-IN-WINDOW: two exercises of one plan can have different windows", async () => {
    const v1 = await createPlan(plan("Bench", "Row"));
    const ids = await sessionsOn(v1, ["2026-02-01", OPENED]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    await sessionsOn(v2, ["2026-10-10"]);
    await renderGraphs(ids[1], iso(OPENED));
    const [bench, row] = graphs();
    expect(edgeLabels(bench)).toEqual(["15 Jul", "10 Oct"]);
    expect(edgeLabels(row)).toEqual(["1 Feb", "15 Jul"]);
  });

  test("C-GV05 R-SESS-3: the switch and the minimum cut do not move a window", async () => {
    const v1 = await createPlan(plan("Bench"));
    const ids = await sessionsOn(v1, ["2026-04-09", "2026-04-10", OPENED]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    await sessionsOn(v2, ["2026-10-10"]);
    await renderGraphs(ids[2], iso(OPENED));
    expect(edgeLabels()).toEqual(["10 Apr", "10 Oct"]);
    await setSwitch(false);
    // Had the window ended on the opened day, 9 Apr would be back.
    expect(edgeLabels()).toEqual(["10 Apr", "15 Jul"]);
    await setSwitch(true);
    await pressChip("60 d");
    expect(edgeLabels()).toEqual(["10 Apr", "10 Oct"]);
  });

  test("C-GV05 R-SESS-3: choosing a period closes every graph's tooltips, and pressing the selected chip does nothing", async () => {
    const id = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(id, [OPENED, "2026-07-20", "2026-07-25"]);
    await renderGraphs(opened, iso(OPENED));
    await tapPlot(0);
    expect(tooltips()).toHaveLength(2);
    await fireEvent.press(chip("6 mo"));
    expect(tooltips()).toHaveLength(2);
    await pressChip("12 mo");
    expect(tooltips()).toEqual([]);
  });

  test("C-GV05 R-SESS-3: the day of the month is clamped when the window starts in a shorter month", async () => {
    const id = await createPlan(plan("Bench"));
    const ids = await sessionsOn(id, ["2026-02-27", "2026-02-28", "2026-08-31"]);
    await renderGraphs(ids[2], iso("2026-08-31"));
    expect(edgeLabels()).toEqual(["28 Feb", "31 Aug"]);
  });
});

describe("Minimum cut", () => {
  async function rhythm(pause: number) {
    const id = await createPlan(plan("Bench"));
    const base = Date.UTC(2026, 0, 1, 10);
    const days = [0, 2, 4, 4 + pause, 6 + pause, 8 + pause];
    let opened = 0;
    for (const [index, day] of days.entries()) {
      const session = await trackSession(id, { at: new Date(base + day * 86_400_000).toISOString(), sets: [[50 + index]] });
      if (index === days.length - 1) opened = session;
    }
    await renderGraphs(opened, new Date(base + (8 + pause) * 86_400_000).toISOString());
  }

  test("C-GV06 R-SESS-3: it shows 7, 14, 30 and 60 d with 14 d selected whenever the view mounts", async () => {
    await rhythm(10);
    expect(screen.getByLabelText("Minimum cut")).toHaveProp("accessibilityRole", "radiogroup");
    for (const name of ["7 d", "30 d", "60 d"]) expect(chip(name)).not.toBeChecked();
    expect(chip("14 d")).toBeChecked();
  });

  test("C-GV06 R-CMP-GRAPH-11: with a 10-day pause in a 2-day rhythm, no cut line at 14 d, and one at 7 d", async () => {
    await rhythm(10);
    expect(cutLines()).toEqual([]);
    await pressChip("7 d");
    expect(cutLines()).toHaveLength(1);
    await pressChip("14 d");
    expect(cutLines()).toEqual([]);
  });

  test("C-GV06 R-CMP-GRAPH-11: a 40-day pause has one at 14 d, 7 d and 30 d and none at 60 d", async () => {
    await rhythm(40);
    expect(cutLines()).toHaveLength(1);
    await pressChip("7 d");
    expect(cutLines()).toHaveLength(1);
    await pressChip("30 d");
    expect(cutLines()).toHaveLength(1);
    await pressChip("60 d");
    expect(cutLines()).toEqual([]);
  });

  test("C-GV06 R-SESS-3: choosing a chip closes every graph's tooltips and does not change the plotted sessions", async () => {
    await rhythm(10);
    const before = plottedCount(graphs()[0]);
    const labels = edgeLabels();
    await tapPlot(0);
    expect(tooltips()).toHaveLength(2);
    await pressChip("7 d");
    expect(tooltips()).toEqual([]);
    expect(plottedCount(graphs()[0])).toBe(before);
    expect(edgeLabels()).toEqual(labels);
  });
});

describe("cuts on the sessions actually plotted", () => {
  const dayIso = (day: number) => new Date(Date.UTC(2026, 0, 1, 10) + day * 86_400_000).toISOString();

  /** Own-version sessions on days 0, 2, 4, 6 and 26, plus another version's on day 16. */
  async function bridged() {
    const v1 = await createPlan(plan("Bench"));
    let opened = 0;
    for (const day of [0, 2, 4, 6, 26]) opened = await trackSession(v1, { at: dayIso(day), sets: [[50 + day]] });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    await trackSession(v2, { at: dayIso(16), sets: [[60]] });
    await renderGraphs(opened, dayIso(26));
  }

  test("C-GV07 R-CMP-GRAPH-11: with the switch on the other version's session bridges the pause, and there is no cut", async () => {
    await bridged();
    expect(plottedCount(graphs()[0])).toBe(6);
    expect(cutLines()).toEqual([]);
  });

  test("C-GV07 R-CMP-GRAPH-11: turned off, the 20-day gap is cut, and back on the line goes again", async () => {
    await bridged();
    await setSwitch(false);
    expect(plottedCount(graphs()[0])).toBe(5);
    expect(cutLines()).toHaveLength(1);
    await setSwitch(true);
    expect(cutLines()).toEqual([]);
  });

  test("C-GV07 R-SESS-3: one plotted session shows 'Not enough data'", async () => {
    const id = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(id, ["2026-01-01"]);
    await renderGraphs(opened, iso("2026-01-01"));
    expect(screen.getByText("Not enough data")).toBeOnTheScreen();
    expect(graphs()).toEqual([]);
  });

  test("C-GV07 R-SESS-3: none plotted while the chain has history shows the period message, by the switch, and widening brings the graph back", async () => {
    const id = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(id, ["2026-03-01", "2026-03-08"]);
    at(iso("2026-06-02"));
    await renderGraphs(opened, iso("2026-06-02"));
    expect(graphs()).toHaveLength(1);

    await pressChip("1 mo");
    expect(screen.getByText("No recorded weights in this period")).toBeOnTheScreen();
    await setSwitch(false);
    expect(screen.getByText("No recorded weights on this version in this period")).toBeOnTheScreen();
    await setSwitch(true);
    await pressChip("6 mo");
    expect(graphs()).toHaveLength(1);
    expect(screen.queryByText("No recorded weights in this period")).not.toBeOnTheScreen();
  });
});
