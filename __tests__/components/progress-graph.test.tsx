import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { DENSE_SESSIONS, ProgressGraph } from "@/components/progress-graph";
import { Colors } from "@/constants/theme";
import type { GraphPoint } from "@/utils/graph-points";

import {
  BLUE,
  cutLines,
  dots,
  edgeLabels,
  graphs,
  layoutGraphs,
  panPlot,
  plotArea,
  PLOT,
  RED,
  selectedDate,
  seriesPaths,
  seriesPoints,
  solidLines,
  SVG_TEXT,
  svgTexts,
  tapPlot,
  tooltips,
} from "../../test/graph";
import { findHosts } from "../../test/render";

const BASE = Date.UTC(2026, 0, 1, 10);
const DAY = 86_400_000;

interface PointShape {
  average?: number;
  max?: number;
  /** Whether the session has the opened session's exercise settings. */
  matches?: boolean;
}

const SETTINGS = { sets: 3, reps: 8, rir: 2, restSecs: 90 };

const point = (day: number, shape: PointShape = {}): GraphPoint => ({
  date: new Date(BASE + day * DAY).toISOString(),
  planVersionId: 1,
  average: shape.average ?? 60,
  max: shape.max ?? 70,
  settings: shape.matches === false ? { ...SETTINGS, rir: 1 } : SETTINGS,
  matches: shape.matches ?? true,
});

const fromDays = (days: number[], shape: PointShape = {}) => days.map((day) => point(day, shape));

interface GraphOptions {
  currentIndex?: number;
  cutMinDays?: number;
  initial?: number | null;
  onChange?: (point: number | null) => void;
}

/** The graph with its selection owned here, as the graphs view owns it. */
function Controlled({ points, currentIndex = -1, cutMinDays, initial = null, onChange }: GraphOptions & { points: GraphPoint[] }) {
  const [selected, setSelected] = useState<number | null>(initial);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ProgressGraph
        points={points}
        currentIndex={currentIndex}
        cutMinDays={cutMinDays}
        selected={selected}
        onSelectedChange={(next) => {
          onChange?.(next);
          setSelected(next);
        }}
      />
    </GestureHandlerRootView>
  );
}

async function renderGraph(points: GraphPoint[], options: GraphOptions = {}) {
  await render(<Controlled points={points} {...options} />);
  await layoutGraphs();
}

const xAt = (fraction: number) => PLOT.left + fraction * PLOT.width;
const textValue = (node: { children: unknown[] }) => node.children.join("");

describe("data and axis", () => {
  test("C-G01 R-CMP-GRAPH-1 R-CMP-GRAPH-10: sessions sit at their chronological position, read from the series path", async () => {
    await renderGraph(fromDays([0, 1, 2, 10]));
    for (const color of [RED, BLUE]) {
      expect(seriesPoints(color).map(([x]) => x)).toEqual([xAt(0), xAt(0.1), xAt(0.2), xAt(1)]);
    }
  });

  test("C-G01 R-CMP-GRAPH-1: only the first and last dates are labelled", async () => {
    await renderGraph(fromDays([0, 1, 2, 10]));
    expect(edgeLabels()).toEqual(["1 Jan", "11 Jan"]);
    expect(svgTexts()).not.toContain("2 Jan");
    expect(svgTexts()).not.toContain("3 Jan");
  });

  test("C-G01 R-CMP-GRAPH-10: sessions that all started at the same instant sit in the middle", async () => {
    await renderGraph(fromDays([5, 5, 5]));
    expect(seriesPoints(RED).map(([x]) => x)).toEqual([xAt(0.5)]);
  });

  test("C-G02 R-CMP-GRAPH-1: the legend names only Average and Heaviest", async () => {
    await renderGraph(fromDays([0, 1]));
    const legend = screen.getAllByText(/.*/).filter((node) => node.type === "Text");
    expect(legend.map(textValue)).toEqual(["Average", "Heaviest"]);
  });

  test("C-G03 R-CMP-GRAPH-2: a segment is solid only between two sessions with the opened session's settings", async () => {
    const points = [
      point(0, { matches: true }),
      point(1, { matches: true }),
      point(2, { matches: false }),
      point(3, { matches: false }),
      point(4, { matches: true }),
    ];
    await renderGraph(points);
    const x = (day: number) => xAt(day / 4);
    for (const color of [RED, BLUE]) {
      const { solid, dotted } = seriesPaths(color);
      expect(solid.map((subpath) => subpath.map(([px]) => px))).toEqual([[x(0), x(1)]]);
      expect(dotted.map((subpath) => subpath.map(([px]) => px))).toEqual([[x(1), x(2), x(3), x(4)]]);
    }
  });

  test("C-G03 R-CMP-GRAPH-2: with every session matching, nothing is dotted", async () => {
    await renderGraph(fromDays([0, 1, 2]));
    expect(seriesPaths(RED).dotted).toEqual([]);
    expect(seriesPaths(BLUE).dotted).toEqual([]);
  });

  test("C-G04 R-CMP-GRAPH-3: the axis is labelled at its start, half and top, following weightAxis", async () => {
    await renderGraph([point(0, { average: 62, max: 66 }), point(1, { average: 66, max: 68 })]);
    expect(svgTexts().filter((text) => text.endsWith("kg"))).toEqual(["60 kg", "65 kg", "70 kg"]);
  });

  test("C-G04 R-CMP-GRAPH-3: there is no guide line besides the baseline", async () => {
    await renderGraph(fromDays([0, 1]));
    expect(solidLines().map((line) => [line.props.y1, line.props.y2])).toEqual([[PLOT.bottom, PLOT.bottom]]);
    expect(cutLines()).toEqual([]);
  });

  test("C-G04 R-CMP-GRAPH-3: an all-zero exercise draws on the baseline, labelled 0, 2.5 and 5 kg", async () => {
    await renderGraph(fromDays([0, 1], { average: 0, max: 0 }));
    expect(svgTexts().filter((text) => text.endsWith("kg"))).toEqual(["0 kg", "2.5 kg", "5 kg"]);
    expect(seriesPoints(BLUE).map(([, y]) => y)).toEqual([PLOT.bottom, PLOT.bottom]);
  });
});

describe("dots", () => {
  test("C-G05 R-CMP-GRAPH-4: only the opened session has dots, bigger and in their line's colour", async () => {
    await renderGraph(fromDays([0, 1, 2]), { currentIndex: 1 });
    const circles = dots();
    expect(circles).toHaveLength(2);
    expect(circles.map((circle) => circle.props.r)).toEqual([6, 6]);
    expect(circles.map((circle) => circle.props.stroke).sort()).toEqual([BLUE, RED].sort());
    expect(circles.map((circle) => circle.props.fill).sort()).toEqual([BLUE, RED].sort());
    expect(new Set(circles.map((circle) => circle.props.cx))).toEqual(new Set([xAt(0.5)]));
  });

  test("C-G05 R-CMP-GRAPH-4: a dot of a session with other settings is hollow", async () => {
    await renderGraph([point(0, { matches: false }), point(1)], { currentIndex: 0 });
    expect(dots().map((circle) => circle.props.fill)).toEqual([Colors.light.background, Colors.light.background]);
  });

  test("C-G05 R-CMP-GRAPH-4: there are no dots when currentIndex is -1", async () => {
    await renderGraph(fromDays([0, 1, 2]), { currentIndex: -1 });
    expect(dots()).toEqual([]);
  });

  test("C-G05 R-CMP-GRAPH-4: the selected session's two dots are drawn while its tooltips are open and go when they close", async () => {
    await renderGraph(fromDays([0, 1, 2]), { currentIndex: 2 });
    expect(dots()).toHaveLength(2);
    await tapPlot(0);
    expect(dots().map((circle) => circle.props.r).sort()).toEqual([3.5, 3.5, 6, 6]);
    await tapPlot(0);
    expect(dots().map((circle) => circle.props.r)).toEqual([6, 6]);
  });

  test("C-G06 R-CMP-GRAPH-5: the red point is lifted only when it would coincide with the blue one", async () => {
    // Axis 55..65, so 140 px over 10 kg: 60.2 is 2.8 px above 60 and 62 is 28 px above.
    await renderGraph([point(0, { average: 60, max: 60.2 }), point(1, { average: 60, max: 62 })], {});
    const y = (w: number) => PLOT.top + (1 - (w - 55) / 10) * PLOT.height;
    const [[, liftedRed], [, trueRed]] = seriesPoints(RED);
    expect(liftedRed).toBeCloseTo(y(60.2) - 3);
    expect(trueRed).toBeCloseTo(y(62));
    expect(seriesPoints(BLUE).map(([, blue]) => blue)).toEqual([y(60), y(60)]);
  });
});

describe("touches", () => {
  test("C-G07 R-CMP-GRAPH-6: only the plot area takes touches", async () => {
    await renderGraph(fromDays([0, 1, 2]));
    expect(graphs()[0].props.pointerEvents).toBe("none");
    expect(plotArea()).toHaveStyle({ position: "absolute", left: PLOT.left, top: PLOT.top, width: PLOT.width, height: PLOT.height });
  });

  test("C-G07 R-CMP-GRAPH-6: a tap on the axis labels selects nothing", async () => {
    const onChange = jest.fn();
    await renderGraph(fromDays([0, 1, 2]), { onChange });
    const label = findHosts((_props, node) => node.type === SVG_TEXT)[0];
    await fireEvent.press(label);
    expect(onChange).not.toHaveBeenCalled();
    expect(tooltips()).toEqual([]);
  });

  // x fractions 0, 0.25, 0.5 and 1: the midpoint of the last two is exactly 300 px.
  const UNEVEN = [0, 2, 4, 8];

  test.each([
    [299, 2],
    [300, 3],
    [301, 3],
    [10, 0],
    [60, 1],
  ])("C-G08 R-CMP-GRAPH-7: a tap at %d px selects session %d, by x position and not by index", async (px, index) => {
    const onChange = jest.fn();
    await renderGraph(fromDays(UNEVEN), { onChange });
    await tapPlot(px);
    expect(onChange).toHaveBeenCalledWith(index);
  });

  test("C-G08 R-CMP-GRAPH-7: both tooltips open with the exact kg values, Heaviest above red and Average below blue", async () => {
    // Axis 25..95: 70 kg at y 62 and 50 kg at y 102, far enough apart.
    await renderGraph([point(0, { average: 30, max: 90 }), point(1, { average: 50, max: 70 }), point(2, { average: 30, max: 90 })]);
    await tapPlot(200);
    const [heaviest, average] = tooltips();
    expect(heaviest.props.stroke).toBe(RED);
    expect(average.props.stroke).toBe(BLUE);
    expect(heaviest.props.y).toBeCloseTo(62 - 3.5 - 3 - 30);
    expect(average.props.y).toBeCloseTo(102 + 3.5 + 3);
    const texts = svgTexts();
    expect(texts).toEqual(expect.arrayContaining(["Heaviest", "70 kg", "Average", "50 kg"]));
  });

  test("C-G08 R-CMP-GRAPH-7: the tooltips are stacked, Heaviest above Average, when the points are close", async () => {
    await renderGraph([point(0, { average: 30, max: 90 }), point(1, { average: 60, max: 64 }), point(2, { average: 30, max: 90 })]);
    await tapPlot(200);
    const [heaviest, average] = tooltips();
    expect(average.props.y - heaviest.props.y).toBeCloseTo(30 + 4);
    expect(average.props.x).toBe(heaviest.props.x);
  });

  test("C-G08 R-CMP-GRAPH-7: they are stacked too when a separate box would cover the other dot", async () => {
    // Axis 0..100: red at y 20 and blue at y 48. Above red does not fit, and below it would cover blue.
    await renderGraph([point(0, { average: 3, max: 95 }), point(1, { average: 74.286, max: 94.286 }), point(2, { average: 3, max: 95 })]);
    await tapPlot(200);
    const [heaviest, average] = tooltips();
    expect(average.props.y - heaviest.props.y).toBeCloseTo(30 + 4);
  });

  test("C-G08 R-CMP-GRAPH-7: the tooltips stay inside the plot area for every session", async () => {
    const points = [point(0, { average: 0, max: 0 }), point(1, { average: 90, max: 90 }), point(2, { average: 0, max: 90 }), point(3, { average: 45, max: 47 })];
    await renderGraph(points);
    for (const px of [0, 133, 266, 400]) {
      await tapPlot(px);
      for (const box of tooltips()) {
        expect(box.props.x).toBeGreaterThanOrEqual(PLOT.left);
        expect(box.props.x + box.props.width).toBeLessThanOrEqual(PLOT.left + PLOT.width);
        expect(box.props.y).toBeGreaterThanOrEqual(PLOT.top);
        expect(box.props.y + box.props.height).toBeLessThanOrEqual(PLOT.bottom);
      }
      // Closing or moving is C-G09's; here each tap lands on a new session.
    }
  });

  test("C-G09 R-CMP-GRAPH-8: tapping nearest to the selected session again closes the tooltips", async () => {
    const onChange = jest.fn();
    await renderGraph(fromDays([0, 1, 2]), { onChange });
    await tapPlot(0);
    expect(tooltips()).toHaveLength(2);
    await tapPlot(10);
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(tooltips()).toEqual([]);
  });

  test("C-G09 R-CMP-GRAPH-8: tapping nearest to another session moves them", async () => {
    const onChange = jest.fn();
    await renderGraph(fromDays([0, 1, 2]), { onChange });
    await tapPlot(0);
    await tapPlot(400);
    expect(onChange).toHaveBeenLastCalledWith(2);
    expect(tooltips()).toHaveLength(2);
  });

  test("C-G10 R-CMP-GRAPH-9: a drag selects the session nearest to where the finger came down, then follows the finger and stays", async () => {
    const onChange = jest.fn();
    await renderGraph(fromDays([0, 1, 2, 3, 4]), { onChange });
    const pan = panPlot();
    await pan.begin(100);
    expect(onChange).not.toHaveBeenCalled();
    // By activation the finger has moved past the threshold; the start still decides.
    await pan.activate(115);
    expect(onChange).toHaveBeenLastCalledWith(1);
    await pan.update(210);
    expect(onChange).toHaveBeenLastCalledWith(2);
    await pan.update(215);
    expect(onChange).toHaveBeenCalledTimes(2);
    await pan.update(400);
    expect(onChange).toHaveBeenLastCalledWith(4);
    await pan.end();
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(tooltips()).toHaveLength(2);
  });

  test("C-G10 R-CMP-GRAPH-9: a drag starting away from an open selection moves it to where the finger came down", async () => {
    const onChange = jest.fn();
    await renderGraph(fromDays([0, 1, 2, 3, 4]), { initial: 0, onChange });
    const pan = panPlot();
    await pan.begin(400);
    await pan.activate(385);
    expect(onChange).toHaveBeenLastCalledWith(4);
    await pan.end();
    expect(tooltips()).toHaveLength(2);
  });

  test("C-G10 R-CMP-GRAPH-9: a drag that ends on the session it selected does not close it", async () => {
    const onChange = jest.fn();
    await renderGraph(fromDays([0, 1, 2]), { initial: 1, onChange });
    const pan = panPlot();
    await pan.begin(200);
    await pan.activate(215);
    await pan.update(205);
    await pan.end();
    expect(onChange).not.toHaveBeenCalled();
    expect(tooltips()).toHaveLength(2);
  });
});

describe("cuts", () => {
  const WEEKLY_WITH_PAUSE = [0, 7, 14, 104, 111, 118];

  test("C-G11 R-CMP-GRAPH-11: a 90-day pause gets one dotted gray line, midway, from the top of the plot area to the baseline", async () => {
    await renderGraph(fromDays(WEEKLY_WITH_PAUSE));
    const [line, ...others] = cutLines();
    expect(others).toEqual([]);
    expect(line.props).toMatchObject({ x1: xAt(0.5), x2: xAt(0.5), y1: PLOT.top, y2: PLOT.bottom, strokeDasharray: "2,4" });
    expect(line.props.stroke).toBe(Colors.light.textSecondary);
  });

  test("C-G11 R-CMP-GRAPH-11: the cut line is drawn before the series, the dots and the tooltips", async () => {
    await renderGraph(fromDays(WEEKLY_WITH_PAUSE), { currentIndex: 5 });
    await tapPlot(0);
    const drawn = findHosts((_props, node) => ["Line", "Path", "Circle", "Rect"].includes(node.type));
    const firstOf = (type: string) => drawn.findIndex((node) => node.type === type);
    const cut = drawn.indexOf(cutLines()[0]);
    expect(cut).toBeLessThan(firstOf("Path"));
    expect(cut).toBeLessThan(firstOf("Circle"));
    expect(cut).toBeLessThan(firstOf("Rect"));
  });

  test("C-G11 R-CMP-GRAPH-11: both series still have a segment across the pause, solid between matching sessions", async () => {
    await renderGraph(fromDays(WEEKLY_WITH_PAUSE));
    for (const color of [RED, BLUE]) {
      const [subpath] = seriesPaths(color).solid;
      expect(subpath.map(([x]) => x)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1].map(xAt));
    }
  });

  test("C-G11 R-CMP-GRAPH-2 R-CMP-GRAPH-11: the segment across the pause is dotted when one end does not match", async () => {
    const points = WEEKLY_WITH_PAUSE.map((day, i) => point(day, { matches: i >= 3 }));
    await renderGraph(points);
    const crossing = seriesPaths(RED).dotted.flat().map(([x]) => x);
    expect(crossing).toContain(xAt(0.4));
    expect(crossing).toContain(xAt(0.6));
  });

  test("C-G11 R-CMP-GRAPH-11: without a long gap no such line is drawn", async () => {
    await renderGraph(fromDays([0, 7, 14, 21, 28]));
    expect(cutLines()).toEqual([]);
  });

  test("C-G11 R-CMP-GRAPH-11: two long gaps give two lines", async () => {
    await renderGraph(fromDays([0, 7, 97, 104, 111, 201, 208, 215]));
    expect(cutLines()).toHaveLength(2);
  });

  test("C-G11 R-CMP-GRAPH-11: a 2-day rhythm with a 10-day gap has no line by default", async () => {
    await renderGraph(fromDays([0, 2, 4, 14, 16, 18]));
    expect(cutLines()).toEqual([]);
  });

  test("C-G11 R-CMP-GRAPH-11: a 2-day rhythm with a 10-day gap has one line with cutMinDays 7", async () => {
    await renderGraph(fromDays([0, 2, 4, 14, 16, 18]), { cutMinDays: 7 });
    expect(cutLines()).toHaveLength(1);
  });

  test.each([
    [[0, 1, 366]],
    [[0, 365]],
  ])("C-G11 R-CMP-GRAPH-11: a graph with three sessions or fewer never has one (days %j)", async (days) => {
    await renderGraph(fromDays(days));
    expect(cutLines()).toEqual([]);
  });
});

describe("selected date", () => {
  const DAYS = [0, 25, 50, 75, 100];

  test("C-G12 R-CMP-GRAPH-12: the selected session's date is centred under it, in the format of the edge labels", async () => {
    await renderGraph(fromDays(DAYS));
    await tapPlot(200);
    const date = selectedDate();
    expect(date?.children).toEqual(["20 Feb"]);
    expect(date?.props.x).toBe(xAt(0.5));
  });

  test.each([
    [0, PLOT.left + 28],
    [400, PLOT.left + PLOT.width - 28],
  ])("C-G12 R-CMP-GRAPH-12: at %d px it is kept inside the plot area's width", async (px, x) => {
    await renderGraph(fromDays(DAYS));
    await tapPlot(px);
    expect(selectedDate()?.props.x).toBe(x);
  });

  test("C-G12 R-CMP-GRAPH-12: a vertical line joins it to the higher of the two points, drawn under the tooltips", async () => {
    await renderGraph([point(0, { average: 30, max: 90 }), point(1, { average: 50, max: 70 }), point(2, { average: 30, max: 90 })]);
    await tapPlot(200);
    const connector = solidLines().find((line) => line.props.x1 === line.props.x2)!;
    expect(connector.props.x1).toBe(xAt(0.5));
    expect(connector.props.y2).toBeCloseTo(62);
    const drawn = findHosts((_props, node) => ["Line", "Rect"].includes(node.type));
    expect(drawn.indexOf(connector)).toBeLessThan(drawn.findIndex((node) => node.type === "Rect"));
  });

  test("C-G12 R-CMP-GRAPH-12: a session just after a cut shows its own real date", async () => {
    await renderGraph(fromDays([0, 7, 14, 104, 111, 118]));
    // After the cut, the fourth session sits at x 0.6.
    await tapPlot(240);
    expect(selectedDate()?.children).toEqual(["15 Apr"]);
  });

  test("C-G12 R-CMP-GRAPH-12: an edge label it would overlap is hidden meanwhile and comes back", async () => {
    await renderGraph(fromDays(DAYS));
    expect(edgeLabels()).toEqual(["1 Jan", "11 Apr"]);
    await tapPlot(0);
    expect(edgeLabels()).toEqual(["11 Apr"]);
    await tapPlot(0);
    expect(edgeLabels()).toEqual(["1 Jan", "11 Apr"]);
    await tapPlot(400);
    expect(edgeLabels()).toEqual(["1 Jan"]);
  });

  test("C-G12 R-CMP-GRAPH-12: an edge label it does not overlap stays", async () => {
    await renderGraph(fromDays(DAYS));
    await tapPlot(200);
    expect(edgeLabels()).toEqual(["1 Jan", "11 Apr"]);
  });
});

describe("dense graphs", () => {
  const CAPTION = "More than 40 sessions: choose a shorter period for details";
  /** `count` weekly sessions with one 90-day pause in the middle. */
  const weekly = (count: number) => {
    const days: number[] = [];
    for (let i = 0; i < count; i++) days.push(i * 7 + (i >= count / 2 ? 90 : 0));
    return days;
  };

  test("C-G13 R-CMP-GRAPH-13: the limit is 40 sessions", () => {
    expect(DENSE_SESSIONS).toBe(40);
  });

  test("C-G13 R-CMP-GRAPH-13: exactly 40 sessions is a normal graph, with touch target, tooltips and cuts", async () => {
    await renderGraph(fromDays(weekly(40)));
    expect(cutLines()).toHaveLength(1);
    await tapPlot(0);
    expect(tooltips()).toHaveLength(2);
    expect(screen.queryByText(CAPTION)).not.toBeOnTheScreen();
  });

  test("C-G13 R-CMP-GRAPH-13: 41 sessions have no touch target and no cut line, and draw the rest with the caption", async () => {
    const points = fromDays(weekly(41));
    await renderGraph(points, { currentIndex: 20 });
    expect(findHosts((props) => Array.isArray(props.handlerTags))).toEqual([]);
    expect(cutLines()).toEqual([]);
    expect(svgTexts().filter((text) => text.endsWith("kg"))).toHaveLength(3);
    expect(screen.getByText("Average")).toBeOnTheScreen();
    expect(screen.getByText("Heaviest")).toBeOnTheScreen();
    expect(edgeLabels()).toHaveLength(2);
    expect(seriesPoints(RED)).toHaveLength(41);
    expect(seriesPoints(BLUE)).toHaveLength(41);
    expect(dots().map((circle) => circle.props.r)).toEqual([6, 6]);
    expect(screen.getByText(CAPTION)).toBeOnTheScreen();
  });

  test("C-G13 R-CMP-GRAPH-13: a dense graph lays its lines at their true chronological positions, the pause uncut", async () => {
    const days = weekly(41);
    await renderGraph(fromDays(days));
    const total = days[days.length - 1];
    const expected = days.map((day) => xAt(day / total));
    seriesPoints(RED).forEach(([x], i) => expect(x).toBeCloseTo(expected[i]));
  });

  test("C-G13 R-CMP-GRAPH-13: a dense graph draws no tooltips and no selected dots even when selected is set", async () => {
    await renderGraph(fromDays(weekly(41)), { initial: 3 });
    expect(tooltips()).toEqual([]);
    expect(dots()).toEqual([]);
    expect(selectedDate()).toBeNull();
  });

  test("C-G13 R-CMP-GRAPH-13: a press on a dense plot area does nothing, and the parent receives it", async () => {
    const onChange = jest.fn();
    await renderGraph(fromDays(weekly(41)), { onChange });
    await fireEvent.press(graphs()[0]);
    expect(onChange).not.toHaveBeenCalled();
  });
});
