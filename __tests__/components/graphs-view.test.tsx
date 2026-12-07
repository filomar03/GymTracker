import { cleanup, fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { TestInstance } from "test-renderer";

import { GraphsView } from "@/components/graphs-view";
import { Accent } from "@/constants/theme";
import { getSessionReplay } from "@/services/tracking";
import { createPlan, modifyPlan } from "@/services/workout";

import { ex, planInput, trackSession } from "../../test/factories";
import {
  cutLines,
  edgeLabels,
  graphs,
  layoutGraphs,
  dots,
  plottedCount,
  seriesPaths,
  RED,
  tapPlot,
  tooltips,
  tooltipValues,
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
/** Selects an exercise match, as a user would (pressing the selected one does nothing). */
const setMatch = async (name: "Strict" | "Flexible") => {
  await fireEvent.press(chip(name));
  await layoutGraphs();
};

/** The settings line of each card, as read, and the parts drawn highlighted. */
const settingsLines = () => screen.getAllByTestId("graph-settings").map((line) => textOf(line));
const highlighted = (index = 0) =>
  descendants(screen.getAllByTestId("graph-settings")[index])
    .filter((node) => StyleSheet.flatten(node.props.style)?.color === Accent)
    .map((node) => textOf(node));

function descendants(node: TestInstance): TestInstance[] {
  return node.children.flatMap((child) => (typeof child === "string" ? [] : [child, ...descendants(child)]));
}

function textOf(node: TestInstance): string {
  return node.children.map((child) => (typeof child === "string" ? child : textOf(child))).join("");
}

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

describe("Exercise match", () => {
  /** Bench at 8 reps on v1 (1 and 8 Jan), then at 10 reps on v2 (15 and 22 Jan); the 15 Jan session is opened. */
  async function twoVersions() {
    const v1 = await createPlan(plan("Bench"));
    await sessionsOn(v1, ["2026-01-01", "2026-01-08"]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    const [opened] = await sessionsOn(v2, ["2026-01-15", "2026-01-22"]);
    return { opened, start: iso("2026-01-15") };
  }

  test("C-GV02 R-SESS-3: it offers Strict and Flexible with Strict selected, and a remount goes back to Strict", async () => {
    const { opened, start } = await twoVersions();
    await renderGraphs(opened, start);
    expect(screen.getByLabelText("Exercise match")).toHaveProp("accessibilityRole", "radiogroup");
    expect(chip("Strict")).toBeChecked();
    expect(chip("Flexible")).not.toBeChecked();
    await setMatch("Flexible");
    expect(chip("Flexible")).toBeChecked();
    await cleanup();
    await renderGraphs(opened, start);
    expect(chip("Strict")).toBeChecked();
    expect(screen.queryByRole("switch")).not.toBeOnTheScreen();
  });

  test("C-GV02 R-SESS-3: Strict plots only the sessions with the opened session's settings, Flexible the whole chain", async () => {
    const { opened, start } = await twoVersions();
    await renderGraphs(opened, start);
    expect(plottedCount(graphs()[0])).toBe(2);
    await setMatch("Flexible");
    expect(plottedCount(graphs()[0])).toBe(4);
    await setMatch("Strict");
    expect(plottedCount(graphs()[0])).toBe(2);
  });

  test("C-GV02 R-SESS-3: 'No recorded weights with these settings in this period' in Strict with only other settings in the window", async () => {
    const v1 = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(v1, ["2025-10-01"]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    await sessionsOn(v2, ["2026-05-01", "2026-06-01"]);
    // The URL's start decides the window (SG-9), so this graph's window holds none of v1's sessions.
    await renderGraphs(opened, iso("2026-06-02"));
    expect(screen.getByText("No recorded weights with these settings in this period")).toBeOnTheScreen();
    expect(graphs()).toEqual([]);
    await setMatch("Flexible");
    expect(plottedCount(graphs()[0])).toBe(2);
  });

  test("C-GV02 R-SES-HAS-HISTORY: 'No recorded weights yet' in either mode when the chain has no sets of the exercise", async () => {
    const id = await createPlan(plan("Bench"));
    const session = await trackSession(id, { at: iso("2026-01-01"), end: null });
    await renderGraphs(session, iso("2026-01-01"));
    expect(screen.getByText("No recorded weights yet")).toBeOnTheScreen();
    await setMatch("Flexible");
    expect(screen.getByText("No recorded weights yet")).toBeOnTheScreen();
  });

  test("C-GV08 R-SESS-3 R-CMP-GRAPH-2: an exercise left unchanged by an edit keeps both versions' sessions in Strict, joined by solid lines", async () => {
    const v1 = await createPlan(plan("Bench", "Row"));
    await sessionsOn(v1, ["2026-01-01", "2026-01-08"]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench"), ONE_SET("Row", 12)] }));
    const [opened] = await sessionsOn(v2, ["2026-01-15", "2026-01-22"]);
    await renderGraphs(opened, iso("2026-01-15"));
    const [bench, row] = graphs();
    expect(plottedCount(bench)).toBe(4);
    expect(seriesPaths(RED, bench).dotted).toEqual([]);
    expect(plottedCount(row)).toBe(2);
  });

  test("C-GV08 R-SESS-3 R-CMP-GRAPH-2: an older RIR leaves those sessions out in Strict; Flexible plots them, joined by dotted lines", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("Bench", { sets: 1, rir: 2 })] }));
    await sessionsOn(v1, ["2026-01-01", "2026-01-08"]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("Bench", { sets: 1, rir: 1 })] }));
    const [opened] = await sessionsOn(v2, ["2026-01-15", "2026-01-22"]);
    await renderGraphs(opened, iso("2026-01-15"));
    expect(plottedCount(graphs()[0])).toBe(2);
    expect(seriesPaths(RED).dotted).toEqual([]);
    await setMatch("Flexible");
    expect(plottedCount(graphs()[0])).toBe(4);
    const { solid, dotted } = seriesPaths(RED);
    expect(dotted.flat()).toHaveLength(3);
    expect(solid.flat()).toHaveLength(2);
  });

  test("C-GV08 R-SESS-3: an exercise held twice plots only its own sets per graph in Strict, and one non-matching point per session in Flexible", async () => {
    const id = await createPlan(planInput({ title: "P", exercises: [ex("Bench", { sets: 1, reps: 5 }), ex("Bench", { sets: 1, reps: 12 })] }));
    let opened = 0;
    for (const [i, date] of ["2026-01-01", "2026-01-08"].entries()) {
      opened = await trackSession(id, { at: iso(date), sets: [[100 + i], [60 + i]] });
    }
    await renderGraphs(opened, iso("2026-01-08"));
    await tapPlot(400, 0);
    await tapPlot(400, 1);
    expect(tooltipValues(graphs()[0])).toEqual(["101 kg", "101 kg"]);
    expect(tooltipValues(graphs()[1])).toEqual(["61 kg", "61 kg"]);
    await setMatch("Flexible");
    for (const graph of graphs()) {
      expect(plottedCount(graph)).toBe(2);
      expect(seriesPaths(RED, graph).solid).toEqual([]);
      // The opened session's dots are hollow: it does not match either block's settings.
      expect(dots(graph).every((circle) => circle.props.fill !== RED && circle.props.fill !== Accent)).toBe(true);
    }
    await tapPlot(400, 0);
    // Both blocks' sets, weighted by their reps: (101 × 5 + 61 × 12) / 17.
    expect(tooltipValues(graphs()[0])).toEqual(["101 kg", "72.765 kg"]);
  });
});

describe("the settings line", () => {
  /** Bench at 8 reps on v1 (1 and 8 Jan), then at 10 on v2 (15 and 22 Jan), Row unchanged; the 22 Jan session is opened. */
  async function twoVersions() {
    const v1 = await createPlan(plan("Bench", "Row"));
    await sessionsOn(v1, ["2026-01-01", "2026-01-08"]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10), ONE_SET("Row")] }));
    const [, opened] = await sessionsOn(v2, ["2026-01-15", "2026-01-22"]);
    return { opened, start: iso("2026-01-22") };
  }

  test("C-GV09 R-SESS-3: at rest each card shows the opened session's settings for its exercise, nothing highlighted", async () => {
    const { opened, start } = await twoVersions();
    await renderGraphs(opened, start);
    expect(settingsLines()).toEqual(["1 set · 10 reps · RIR 2 · rest 90 s", "1 set · 8 reps · RIR 2 · rest 90 s"]);
    expect(highlighted(0)).toEqual([]);
    expect(highlighted(1)).toEqual([]);
  });

  test("C-GV09 R-SESS-3: selecting a session with 8 reps shows '8 reps' highlighted and the rest plain; closing goes back", async () => {
    const { opened, start } = await twoVersions();
    await renderGraphs(opened, start);
    await setMatch("Flexible");
    await tapPlot(0, 0);
    expect(settingsLines()[0]).toBe("1 set · 8 reps · RIR 2 · rest 90 s");
    expect(highlighted(0)).toEqual(["8 reps"]);
    const differs = screen.getByText("8 reps");
    expect(StyleSheet.flatten(differs.props.style)).toMatchObject({ color: Accent, fontWeight: "700" });
    await tapPlot(400, 0);
    expect(settingsLines()[0]).toBe("1 set · 10 reps · RIR 2 · rest 90 s");
    expect(highlighted(0)).toEqual([]);
    await tapPlot(400, 0);
    expect(settingsLines()[0]).toBe("1 set · 10 reps · RIR 2 · rest 90 s");
  });

  test("C-GV09 R-SESS-3: it shows when the card has a message instead of a graph", async () => {
    const id = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(id, ["2026-01-01"]);
    await renderGraphs(opened, iso("2026-01-01"));
    expect(screen.getByText("Not enough data")).toBeOnTheScreen();
    expect(settingsLines()).toEqual(["1 set · 8 reps · RIR 2 · rest 90 s"]);
  });

  test("C-GV09 R-SESS-3 R-CMP-GRAPH-13: a dense graph keeps the opened session's settings", async () => {
    const v1 = await createPlan(plan("Bench"));
    const days = Array.from({ length: 41 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i, 10)).toISOString().slice(0, 10));
    await sessionsOn(v1, days.slice(0, 40));
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    const [opened] = await sessionsOn(v2, days.slice(40));
    await renderGraphs(opened, iso(days[40]));
    await setMatch("Flexible");
    expect(plottedCount(graphs()[0])).toBe(41);
    await fireEvent.press(screen.getByText("Bench"));
    expect(settingsLines()).toEqual(["1 set · 10 reps · RIR 2 · rest 90 s"]);
    expect(highlighted(0)).toEqual([]);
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

  test("C-GV04 R-SESS-3: changing the exercise match closes every graph's tooltips", async () => {
    await twoGraphs();
    await setMatch("Flexible");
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
    // After the two "Exercise match" radios.
    expect(chips.slice(2, 7)).toEqual([false, false, false, true, false]);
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
    // Bench's 10 Oct session has other settings: Flexible plots it.
    await setMatch("Flexible");
    const [bench, row] = graphs();
    expect(edgeLabels(bench)).toEqual(["15 Jul", "10 Oct"]);
    expect(edgeLabels(row)).toEqual(["1 Feb", "15 Jul"]);
  });

  test("C-GV05 R-SESS-3: the exercise match and the minimum cut do not move a window", async () => {
    const v1 = await createPlan(plan("Bench"));
    const ids = await sessionsOn(v1, ["2026-04-09", "2026-04-10", OPENED]);
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    await sessionsOn(v2, ["2026-10-10"]);
    await renderGraphs(ids[2], iso(OPENED));
    // Strict leaves 10 Oct out, but the window still ends there: had it ended on the opened day, 9 Apr would be in.
    expect(edgeLabels()).toEqual(["10 Apr", "15 Jul"]);
    await setMatch("Flexible");
    expect(edgeLabels()).toEqual(["10 Apr", "10 Oct"]);
    await setMatch("Strict");
    await pressChip("60 d");
    expect(edgeLabels()).toEqual(["10 Apr", "15 Jul"]);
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

  /** Sessions at 8 reps on days 0, 2, 4, 6 and 26 (26 opened), plus one at 10 reps on another version on day 16. */
  async function bridged() {
    const v1 = await createPlan(plan("Bench"));
    let opened = 0;
    for (const day of [0, 2, 4, 6, 26]) opened = await trackSession(v1, { at: dayIso(day), sets: [[50 + day]] });
    const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ONE_SET("Bench", 10)] }));
    await trackSession(v2, { at: dayIso(16), sets: [[60]] });
    await renderGraphs(opened, dayIso(26));
  }

  test("C-GV07 R-CMP-GRAPH-11: in Flexible the other settings' session bridges the pause, and there is no cut", async () => {
    await bridged();
    await setMatch("Flexible");
    expect(plottedCount(graphs()[0])).toBe(6);
    expect(cutLines()).toEqual([]);
  });

  test("C-GV07 R-CMP-GRAPH-11: in Strict the 20-day gap is cut, and in Flexible the line goes again", async () => {
    await bridged();
    expect(plottedCount(graphs()[0])).toBe(5);
    expect(cutLines()).toHaveLength(1);
    await setMatch("Flexible");
    expect(cutLines()).toEqual([]);
    await setMatch("Strict");
    expect(cutLines()).toHaveLength(1);
  });

  test("C-GV07 R-SESS-3: one plotted session shows 'Not enough data'", async () => {
    const id = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(id, ["2026-01-01"]);
    await renderGraphs(opened, iso("2026-01-01"));
    expect(screen.getByText("Not enough data")).toBeOnTheScreen();
    expect(graphs()).toEqual([]);
  });

  test("C-GV07 R-SESS-3: none plotted while the chain has history shows the period message, by the match, and widening brings the graph back", async () => {
    const id = await createPlan(plan("Bench"));
    const [opened] = await sessionsOn(id, ["2026-03-01", "2026-03-08"]);
    at(iso("2026-06-02"));
    await renderGraphs(opened, iso("2026-06-02"));
    expect(graphs()).toHaveLength(1);

    await pressChip("1 mo");
    expect(screen.getByText("No recorded weights with these settings in this period")).toBeOnTheScreen();
    await setMatch("Flexible");
    expect(screen.getByText("No recorded weights in this period")).toBeOnTheScreen();
    await setMatch("Strict");
    await pressChip("6 mo");
    expect(graphs()).toHaveLength(1);
    expect(screen.queryByText(/^No recorded weights/)).not.toBeOnTheScreen();
  });
});
