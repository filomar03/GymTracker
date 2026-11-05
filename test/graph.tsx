/**
 * Reading and driving rendered progress graphs (design D10). The fake
 * `react-native-svg` keeps its props, so everything is read from the host
 * elements: series paths, cut lines, dots, tooltips and date labels.
 */
import { act, fireEvent, screen } from "@testing-library/react-native";
import { createGestureController } from "react-native-gesture-handler/jest-utils";
import type { TestInstance } from "test-renderer";

import { Accent } from "@/constants/theme";

import { findHosts } from "./render";

export const RED = "#e5484d";
export const BLUE = Accent;

/** A layout width that gives a plot area of exactly 400 px. */
export const WIDTH = 464;
export const PLOT = { left: 52, width: 400, top: 12, height: 140, bottom: 152 };

const hostsOf = (root: TestInstance | null, type: string): TestInstance[] =>
  root
    ? root.queryAll((node) => node.type === type)
    : findHosts((_props, node) => node.type === type);

/** Every graph's Svg, in order. */
export const graphs = () => findHosts((_props, node) => node.type === "Svg");

/** Measures every graph that has not been measured, as the native layout would. */
export async function layoutGraphs(width = WIDTH): Promise<void> {
  const boxes = findHosts((props) => {
    const style = Object.assign({}, ...[props.style].flat(Infinity).filter(Boolean));
    return typeof props.onLayout === "function" && style.height === 180;
  });
  for (const box of boxes) {
    await fireEvent(box, "layout", { nativeEvent: { layout: { width, height: 180 } } });
  }
}

export interface SeriesPaths {
  solid: [number, number][][];
  dotted: [number, number][][];
}

/**
 * The data points of path data made of `M x,y` followed by cubic segments
 * `C c1 c2 x,y` (the smooth curve through the points): each subpath's start
 * and the end of every segment, the control points left out.
 */
function parsePath(d: string): [number, number][][] {
  const pair = (text: string) => text.split(",").map(Number) as [number, number];
  return d
    .split("M")
    .filter(Boolean)
    .map((subpath) => {
      const [start, ...segments] = subpath.split("C");
      return [pair(start), ...segments.map((segment) => pair(segment.trim().split(" ")[2]))];
    });
}

/** A series' subpaths, by line style. */
export function seriesPaths(color: string, graph: TestInstance | null = null): SeriesPaths {
  const paths = hostsOf(graph, "Path").filter((path) => path.props.stroke === color);
  const of = (dotted: boolean) =>
    paths.filter((path) => (path.props.strokeDasharray !== undefined) === dotted).flatMap((path) => parsePath(path.props.d));
  return { solid: of(false), dotted: of(true) };
}

/** A series' points, oldest first, whichever line style holds them. */
export function seriesPoints(color: string, graph: TestInstance | null = null): [number, number][] {
  const { solid, dotted } = seriesPaths(color, graph);
  const byX = new Map<number, number>();
  for (const [x, y] of [...solid, ...dotted].flat()) byX.set(x, y);
  return [...byX.entries()].sort(([a], [b]) => a - b);
}

/** How many sessions a graph plots. Sessions at one instant count once. */
export const plottedCount = (graph: TestInstance) => seriesPoints(RED, graph).length;

/** The dotted gray vertical lines marking cut pauses. */
export const cutLines = (graph: TestInstance | null = null) =>
  hostsOf(graph, "Line").filter((line) => line.props.strokeDasharray !== undefined);

/** The non-dotted lines: the baseline, and the selected date's connector while it shows. */
export const solidLines = (graph: TestInstance | null = null) =>
  hostsOf(graph, "Line").filter((line) => line.props.strokeDasharray === undefined);

export const dots = (graph: TestInstance | null = null) => hostsOf(graph, "Circle");

/** The two tooltip boxes while they are open: Heaviest, then Average. */
export const tooltips = (graph: TestInstance | null = null) => hostsOf(graph, "Rect");

const textOf = (node: TestInstance) => node.children.join("");

/** The host type of the fake's `Text`. */
export const SVG_TEXT = "RCTText";

/** Every text drawn in the Svg. */
export const svgTexts = (graph: TestInstance | null = null) => hostsOf(graph, SVG_TEXT).map(textOf);

/** The weights the open tooltips show: Heaviest, then Average. */
export const tooltipValues = (graph: TestInstance | null = null) =>
  hostsOf(graph, SVG_TEXT)
    .filter((text) => text.props.fontSize === 12)
    .map(textOf);

/** The bold date under the selected session, or null. */
export const selectedDate = (graph: TestInstance | null = null) =>
  hostsOf(graph, SVG_TEXT).find((text) => text.props.fontWeight === "600" && text.props.textAnchor === "middle") ?? null;

/** Texts in the order drawn with a date's textAnchor: the edge labels are start and end. */
export const edgeLabels = (graph: TestInstance | null = null) =>
  hostsOf(graph, SVG_TEXT)
    .filter((text) => text.props.y === 172 && text.props.textAnchor !== "middle")
    .map(textOf);

/** The gesture detectors over the plot areas, in order. */
const detectors = () => findHosts((props) => Array.isArray(props.handlerTags) && props.pointerEvents === "box-none");

/** The plot area of a graph: the child of its pan detector. */
export function plotArea(index = 0): TestInstance {
  const plots = detectors().filter((detector) => {
    const [child] = detector.children as TestInstance[];
    const style = Object.assign({}, ...[child?.props.style].flat(Infinity).filter(Boolean));
    return style.position === "absolute" && style.left === PLOT.left;
  });
  return plots[index].children[0] as TestInstance;
}

/** A tap at `x` px from the left edge of a graph's plot area, anywhere in its height. */
export async function tapPlot(x: number, index = 0): Promise<void> {
  await fireEvent.press(plotArea(index), { nativeEvent: { locationX: x, locationY: 70 } });
}

/** A horizontal drag on a graph's plot area through its real gesture callbacks. */
export function panPlot(index = 0) {
  const detector = plotArea(index).parent as TestInstance;
  const gesture = {
    type: "PanGestureHandler",
    handlerTag: detector.props.handlerTags[0],
    config: {},
    detectorCallbacks: { jsEventHandler: detector.props.onGestureHandlerStateChange },
  };
  const controller = createGestureController(gesture as never);
  const step = (run: () => void) => act(async () => run());
  return {
    begin: (x: number) => step(() => controller.begin({ x } as never)),
    activate: (x: number) => step(() => controller.activate({ x } as never)),
    update: (x: number) => step(() => controller.update({ x } as never)),
    end: () => step(() => controller.end()),
  };
}

export { screen };
