import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureConfig } from "react-native-gesture-handler";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";

import { Accent, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { weightAxis } from "@/utils/graph-axis";
import { layoutTimeline, nearestIndex } from "@/utils/graph-time";
import { formatWeight } from "@/utils/weight";

/** One session of the exercise: the average and heaviest weight of its sets. */
export interface GraphPoint {
  /** ISO start time of the session. */
  date: string;
  average: number;
  max: number;
  /** True when the session belongs to the viewed session's plan version. */
  own: boolean;
}

export interface ProgressGraphProps {
  /** Oldest first, at least two. */
  points: GraphPoint[];
  /** Index of the viewed session in `points`, or -1 when it has none. */
  currentIndex: number;
  /** Shortest pause that can be cut, in days (`CUT_MIN_DAYS` by default). */
  cutMinDays?: number;
  /** Index of the session whose tooltips are open, or null. A dense graph ignores it. */
  selected?: number | null;
  /** Called with the next selection: a session's index, or null to close the tooltips. */
  onSelectedChange?: (point: number | null) => void;
}

export type SeriesKey = "max" | "average";

/** A graph with more sessions than this is dense: lines only, no touch handling. */
export const DENSE_SESSIONS = 40;

const HEIGHT = 180;
const PAD = { left: 52, right: 12, top: 12, bottom: 28 };
/** Baseline of the date labels, in the bottom padding. */
const DATE_Y = HEIGHT - 8;
/**
 * Estimated width (px) of a date label ("28 Jun"): `react-native-svg` cannot
 * measure text, so it is a generous constant.
 */
const DATE_LABEL_WIDTH = 56;
/** Heaviest-weight line; the average line is the app accent. */
const RED = "#e5484d";
/** Dot radius, and the bigger one for the viewed session. */
const DOT_R = 3.5;
const CURRENT_DOT_R = 6;
/** A session's points closer than this (px) get their two tooltips stacked. */
const BOTH_WITHIN = 24;
/** One tooltip box; a pair is stacked `stack` px apart, `gap` px from the dot. */
const TOOLTIP = { width: 76, height: 30, stack: 4, gap: 3 };
/**
 * A session's red point is drawn this many px higher when it is less than this
 * many px above its blue one, so it stays visible where they coincide.
 */
const RED_OFFSET = 3;
/**
 * Horizontal drags on the plot area: they activate before the tab pager does
 * (at 15 px), so they never switch tabs, and vertical drags fail them and
 * scroll the list. Callbacks run on JS to update the selection.
 */
const DRAG = {
  activeOffsetX: [-10, 10] as [number, number],
  failOffsetY: [-10, 10] as [number, number],
  runOnJS: true,
};

/** The two series, drawn in this order: red first so blue stays on top. */
const SERIES = [
  { key: "max", color: RED, label: "Heaviest" },
  { key: "average", color: Accent, label: "Average" },
] as const;

/** The rectangle in which points can be plotted. */
interface PlotArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Top-left corner of a block of `count` stacked tooltips for the dots at `cx`
 * spanning `topY`..`bottomY` (one dot: both equal), with radius `r`. The block
 * is centred on `cx` and goes right above the dots, or right below them when
 * `preferBelow`; if that side does not fit it takes the other, and if neither
 * fits it is pinned to the edge of the side with more room (covering the
 * dots). It never leaves `area`, horizontally or vertically.
 */
export function placeTooltips(
  cx: number,
  topY: number,
  bottomY: number,
  r: number,
  count: number,
  preferBelow: boolean,
  area: PlotArea,
) {
  const w = TOOLTIP.width;
  const h = count * TOOLTIP.height + (count - 1) * TOOLTIP.stack;
  const left = Math.max(area.left, Math.min(cx - w / 2, area.right - w));
  const above = topY - r - TOOLTIP.gap - h;
  const below = bottomY + r + TOOLTIP.gap;
  const fits = (t: number) => t >= area.top && t + h <= area.bottom;
  const fit = (preferBelow ? [below, above] : [above, below]).find(fits);
  const top = fit ?? (above - area.top >= area.bottom - (below + h) ? area.top : area.bottom - h);
  // A plot shorter than the block keeps it pinned to the top.
  return { left, top: Math.max(area.top, Math.min(top, area.bottom - h)), height: h };
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/**
 * Path data of one series through `xy` (oldest first): `solid` holds the
 * segments whose two ends are `own`, `dotted` the others, and consecutive
 * segments of the same kind share one subpath. Either may be empty.
 */
function seriesPaths(xy: [number, number][], own: boolean[]) {
  const d = { solid: "", dotted: "" };
  let last: keyof typeof d | null = null;
  for (let i = 1; i < xy.length; i++) {
    const kind = own[i - 1] && own[i] ? "solid" : "dotted";
    if (kind !== last) d[kind] += `M${xy[i - 1][0]},${xy[i - 1][1]}`;
    d[kind] += `L${xy[i][0]},${xy[i][1]}`;
    last = kind;
  }
  return d;
}

/** True when the horizontal spans `[a0, a1]` and `[b0, b1]` intersect. */
const overlaps = ([a0, a1]: [number, number], [b0, b1]: [number, number]) => a0 < b1 && b0 < a1;

/**
 * Presentational line graph (x: session start time; y: weight in kg) with two
 * lines, red for the heaviest weight and blue for the average, and a legend.
 * Sessions sit at their chronological position (`layoutTimeline`), labelled
 * with the first and last dates; a pause longer than `cutMinDays` and four
 * typical gaps is cut to one typical gap and marked by a vertical dotted gray
 * line. The y axis (`weightAxis`) starts at the multiple of 5 below the lowest
 * average, never below 0 kg, drawn as the baseline (the only guide line), and
 * tops out at the next multiple of 5 above the heaviest weight, labelled at its
 * start, half and top; a session's red point is drawn `RED_OFFSET` px high only
 * when it is less than `RED_OFFSET` px from its blue one, so it never hides
 * under blue. On both lines a segment is solid when both its ends are `own`,
 * dotted otherwise. Only the viewed session is drawn as dots, bigger, in their
 * line's colour; the `selected` session's dots are drawn too.
 *
 * Only the plot area takes touches, by horizontal position alone: a tap
 * selects the nearest session, or closes when that is the `selected` one; a
 * horizontal drag selects the session nearest to where the finger came down,
 * opening its tooltips whatever was selected, then moves the selection with the
 * finger (`DRAG`) and keeps the parent's tab pager still. Changes go through
 * `onSelectedChange`. The
 * `selected` session shows both tooltips with its exact weights, Heaviest
 * above its red point and Average below its blue one, each placed as for a
 * lone dot, or stacked (Heaviest above Average) when its points are within
 * `BOTH_WITHIN` px or the two boxes would overlap or cover the other dot.
 * Tooltips are kept inside the plot area (`placeTooltips`). The selected
 * session's date, in the format of the edge labels, sits on the axis under it,
 * kept inside the plot area's width and joined to its higher point by a
 * vertical line under the tooltips; an edge date label it would overlap is
 * hidden meanwhile.
 *
 * With more than `DENSE_SESSIONS` points the graph is dense: no cuts, no
 * touch handling (so the pager takes horizontal swipes), no selection, only
 * the viewed session's dots, and a caption asking to choose a shorter period.
 */
export function ProgressGraph({
  points,
  currentIndex,
  cutMinDays,
  selected: selectedProp,
  onSelectedChange,
}: ProgressGraphProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const dense = points.length > DENSE_SESSIONS;
  const selected = dense ? null : (selectedProp ?? null);

  const { min: yMin, max: yMax } = weightAxis(
    Math.min(...points.map((p) => p.average)),
    Math.max(...points.map((p) => p.max)),
  );
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const timeline = layoutTimeline(points.map((p) => Date.parse(p.date)), { cut: !dense, cutMinDays });
  const x = (i: number) => PAD.left + timeline.x[i] * plotW;
  const y = (w: number) => PAD.top + (1 - (w - yMin) / (yMax - yMin)) * plotH;
  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  const dotR = (i: number) => (i === currentIndex ? CURRENT_DOT_R : DOT_R);
  const hasDots = (i: number) => i === currentIndex || i === selected;

  // `max >= average`, so the gap is never negative.
  const redOffset = (p: GraphPoint) => (y(p.average) - y(p.max) < RED_OFFSET ? RED_OFFSET : 0);
  /** Where a point is drawn: lines, dots and tooltips all use it. */
  const pointY = (p: GraphPoint, key: SeriesKey) => y(p[key]) - (key === "max" ? redOffset(p) : 0);
  /** The session horizontally nearest to `px`, in plot-area coordinates. */
  const nearest = (px: number) => nearestIndex(timeline.x, plotW > 0 ? px / plotW : 0);

  // Read by the drag callbacks, which are built once so the re-renders a drag
  // causes never rebuild the active gesture.
  const latest = useRef({ selected, nearest, onSelectedChange });
  useEffect(() => {
    latest.current = { selected, nearest, onSelectedChange };
  });
  // The session under the dragging finger.
  const dragAt = useRef(-1);
  // Where the finger came down: by activation it has moved past `DRAG.activeOffsetX`,
  // and on Android the translation restarts there, so the event no longer tells.
  const dragStartX = useRef(0);
  const drag = usePanGesture(
    useMemo<PanGestureConfig>(
      () => ({
        ...DRAG,
        onBegin: (e) => {
          dragStartX.current = e.x;
        },
        onActivate: () => {
          const start = latest.current.nearest(dragStartX.current);
          dragAt.current = start;
          if (start !== latest.current.selected) latest.current.onSelectedChange?.(start);
        },
        onUpdate: (e) => {
          const next = latest.current.nearest(e.x);
          if (next === dragAt.current) return;
          dragAt.current = next;
          latest.current.onSelectedChange?.(next);
        },
      }),
      [],
    ),
  );

  const selectedPoint = selected != null ? points[selected] : undefined;
  const tooltips = (() => {
    if (selected == null || !selectedPoint) return null;
    const cx = x(selected);
    const r = dotR(selected);
    const area = { left: PAD.left, right: width - PAD.right, top: PAD.top, bottom: HEIGHT - PAD.bottom };
    const redY = pointY(selectedPoint, "max");
    const blueY = pointY(selectedPoint, "average");
    // Each placed as a lone dot's tooltip would be, unless the points are too
    // close, or the boxes would overlap or cover the other dot: then one
    // stacked pair. All share `left`, so only the vertical spans matter.
    const pair = placeTooltips(cx, redY, blueY, r, 2, false, area);
    const heaviest = placeTooltips(cx, redY, redY, r, 1, false, area);
    const average = placeTooltips(cx, blueY, blueY, r, 1, true, area);
    const apart =
      blueY - redY >= BOTH_WITHIN &&
      heaviest.top + TOOLTIP.height <= Math.min(average.top, blueY - r) &&
      average.top >= redY + r;
    return {
      left: pair.left,
      // In SERIES order: Heaviest, then Average.
      tops: apart ? [heaviest.top, average.top] : [pair.top, pair.top + TOOLTIP.height + TOOLTIP.stack],
      point: selectedPoint,
    };
  })();

  // The selected session's date: centred under it but kept inside the plot
  // area's width, with its connector up to the higher of its two points.
  const date = (() => {
    if (selected == null || !selectedPoint) return null;
    const half = DATE_LABEL_WIDTH / 2;
    const center = Math.max(PAD.left + half, Math.min(x(selected), width - PAD.right - half));
    return {
      text: shortDate(selectedPoint.date),
      center,
      span: [center - half, center + half] as [number, number],
      lineX: x(selected),
      lineTop: Math.min(pointY(selectedPoint, "max"), pointY(selectedPoint, "average")),
    };
  })();
  const lastIndex = points.length - 1;
  // Edge labels as anchored below: the first starts at the left end and the
  // last ends at the right end.
  const firstSpan: [number, number] = [x(0), x(0) + DATE_LABEL_WIDTH];
  const lastSpan: [number, number] = [x(lastIndex) - DATE_LABEL_WIDTH, x(lastIndex)];
  const showFirst = !date || !overlaps(firstSpan, date.span);
  const showLast = !date || !overlaps(lastSpan, date.span);

  return (
    <View style={styles.graph}>
      <View style={styles.legend}>
        {[...SERIES].reverse().map((series) => (
          <View key={series.key} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: series.color }]} />
            <ThemedText themeColor="textSecondary" style={styles.legendLabel}>
              {series.label}
            </ThemedText>
          </View>
        ))}
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.box}>
        {width > 0 && (
          // Ignores touches, so outside the plot area they reach the parent.
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            <Line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(yMin)}
              y2={y(yMin)}
              stroke={theme.textSecondary}
              strokeWidth={1}
            />
            {ticks.map((tick) => (
              <SvgText key={tick} x={PAD.left - 6} y={y(tick) + 4} fontSize={11} fill={theme.textSecondary} textAnchor="end">
                {`${formatWeight(tick)} kg`}
              </SvgText>
            ))}
            {/* Cuts and the date connector go under the series, so the data stays on top. */}
            {timeline.cuts.map((i) => {
              const cx = (x(i) + x(i + 1)) / 2;
              return (
                <Line
                  key={`c${i}`}
                  x1={cx}
                  x2={cx}
                  y1={PAD.top}
                  y2={y(yMin)}
                  stroke={theme.textSecondary}
                  strokeOpacity={0.5}
                  strokeWidth={1}
                  strokeDasharray="2,4"
                />
              );
            })}
            {date && (
              <Line
                x1={date.lineX}
                x2={date.lineX}
                y1={DATE_Y - 12}
                y2={date.lineTop}
                stroke={theme.textSecondary}
                strokeWidth={1}
              />
            )}
            {SERIES.map(({ key, color }) => {
              const d = seriesPaths(
                points.map((p, i) => [x(i), pointY(p, key)]),
                points.map((p) => p.own),
              );
              return (
                <G key={key}>
                  {d.solid !== "" && (
                    <Path d={d.solid} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                  )}
                  {d.dotted !== "" && (
                    <Path d={d.dotted} fill="none" stroke={color} strokeWidth={2} strokeDasharray="2,5" strokeLinecap="round" />
                  )}
                  {points.map((p, i) =>
                    hasDots(i) ? (
                      <Circle
                        key={`p${i}`}
                        cx={x(i)}
                        cy={pointY(p, key)}
                        r={dotR(i)}
                        fill={p.own ? color : theme.background}
                        stroke={color}
                        strokeWidth={2}
                      />
                    ) : null,
                  )}
                </G>
              );
            })}
            {showFirst && (
              <SvgText x={x(0)} y={DATE_Y} fontSize={11} fill={theme.textSecondary} textAnchor="start">
                {shortDate(points[0].date)}
              </SvgText>
            )}
            {showLast && (
              <SvgText x={x(lastIndex)} y={DATE_Y} fontSize={11} fill={theme.textSecondary} textAnchor="end">
                {shortDate(points[lastIndex].date)}
              </SvgText>
            )}
            {date && (
              <SvgText x={date.center} y={DATE_Y} fontSize={11} fontWeight="600" fill={theme.text} textAnchor="middle">
                {date.text}
              </SvgText>
            )}
            {/* Drawn last so they sit over the lines, dots and date connector. */}
            {tooltips &&
              SERIES.map((series, k) => (
                <G key={series.key}>
                  <Rect
                    x={tooltips.left}
                    y={tooltips.tops[k]}
                    width={TOOLTIP.width}
                    height={TOOLTIP.height}
                    rx={6}
                    fill={theme.background}
                    stroke={series.color}
                    strokeWidth={1}
                  />
                  <SvgText x={tooltips.left + 7} y={tooltips.tops[k] + 12} fontSize={10} fill={theme.textSecondary}>
                    {series.label}
                  </SvgText>
                  <SvgText x={tooltips.left + 7} y={tooltips.tops[k] + 25} fontSize={12} fontWeight="600" fill={theme.text}>
                    {`${formatWeight(tooltips.point[series.key])} kg`}
                  </SvgText>
                </G>
              ))}
          </Svg>
        )}
        {/*
          The plot area's touch target, over the Svg; coordinates are relative
          to it. A dense graph has none, so swipes reach the tab pager.
        */}
        {!dense && (
          <GestureDetector gesture={drag}>
            <Pressable
              accessible={false}
              onPress={(e) => {
                const i = nearest(e.nativeEvent.locationX);
                onSelectedChange?.(i === selected ? null : i);
              }}
              style={[styles.plot, { width: plotW, height: plotH }]}
            />
          </GestureDetector>
        )}
      </View>
      {dense && (
        <ThemedText themeColor="textSecondary" style={styles.caption}>
          {`More than ${DENSE_SESSIONS} sessions: choose a shorter period for details`}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  graph: {
    alignSelf: "stretch",
    gap: Spacing.one,
  },
  legend: {
    flexDirection: "row",
    gap: Spacing.three,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
  },
  swatch: {
    width: 14,
    height: 3,
    borderRadius: 1.5,
  },
  legendLabel: {
    fontSize: 12,
  },
  box: {
    height: HEIGHT,
    alignSelf: "stretch",
  },
  plot: {
    position: "absolute",
    left: PAD.left,
    top: PAD.top,
  },
  caption: {
    fontSize: 12,
  },
});
