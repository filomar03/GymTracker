import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";

import { Spacing, Type, Radius, ChartMax, ChartAverage } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { usePlotDrag } from "@/hooks/use-plot-drag";
import { useTheme } from "@/hooks/use-theme";
import { weightAxis } from "@/utils/graph-axis";
import { dateLabelLayout, seriesPaths, TOOLTIP, tooltipLayout } from "@/utils/graph-layout";
import type { GraphPoint } from "@/utils/graph-points";
import { layoutTimeline, nearestIndex } from "@/utils/graph-time";
import { formatWeight } from "@/utils/weight";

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
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;
/** Baseline of the date labels, in the bottom padding. */
const DATE_Y = HEIGHT - 8;
/** Heaviest-weight line; the average line is the app accent. */
const RED = ChartMax;
/** Dot radius, and the bigger one for the viewed session. */
const DOT_R = 3.5;
const CURRENT_DOT_R = 6;
/**
 * A session's red point is drawn this many px higher when it is less than this
 * many px above its blue one, so it stays visible where they coincide.
 */
const RED_OFFSET = 3;

/** The two series, drawn in this order: red first so blue stays on top. */
const SERIES = [
  { key: "max", color: RED, label: "Heaviest" },
  { key: "average", color: ChartAverage, label: "Average" },
] as const;

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** Where values land in the Svg. */
interface GraphScale {
  yMin: number;
  yMax: number;
  x: (i: number) => number;
  y: (w: number) => number;
  /** Where a point is drawn: lines, dots and tooltips all use it. */
  pointY: (p: GraphPoint, key: SeriesKey) => number;
}

function graphScale(points: GraphPoint[], timelineX: number[], plotW: number): GraphScale {
  const { min: yMin, max: yMax } = weightAxis(
    Math.min(...points.map((p) => p.average)),
    Math.max(...points.map((p) => p.max)),
  );
  const y = (w: number) => PAD.top + (1 - (w - yMin) / (yMax - yMin)) * PLOT_H;
  // `max >= average`, so the gap is never negative.
  const redOffset = (p: GraphPoint) => (y(p.average) - y(p.max) < RED_OFFSET ? RED_OFFSET : 0);
  return {
    yMin,
    yMax,
    x: (i) => PAD.left + timelineX[i] * plotW,
    y,
    pointY: (p, key) => y(p[key]) - (key === "max" ? redOffset(p) : 0),
  };
}

/** Tooltip and date placement of the selected session; null when none is open. */
function selectionLayout(
  points: GraphPoint[],
  selected: number | null,
  scale: GraphScale,
  dotR: (i: number) => number,
  width: number,
) {
  const point = selected != null ? points[selected] : undefined;
  if (selected == null || !point) return null;
  const area = { left: PAD.left, right: width - PAD.right, top: PAD.top, bottom: HEIGHT - PAD.bottom };
  const cx = scale.x(selected);
  const redY = scale.pointY(point, "max");
  const blueY = scale.pointY(point, "average");
  return {
    point,
    tooltips: tooltipLayout(cx, redY, blueY, dotR(selected), area),
    date: {
      ...dateLabelLayout(cx, scale.x(0), scale.x(points.length - 1), area),
      text: shortDate(point.date),
      lineX: cx,
      // The connector goes up to the higher of the two points.
      lineTop: Math.min(redY, blueY),
    },
  };
}

type Selection = NonNullable<ReturnType<typeof selectionLayout>>;

/** The names of the two lines. */
function GraphLegend() {
  return (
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
  );
}

/** The baseline, the weight labels, the cut pauses and the date connector. */
function GraphAxes({
  scale,
  width,
  cuts,
  date,
}: {
  scale: GraphScale;
  width: number;
  cuts: number[];
  date: Selection["date"] | undefined;
}) {
  const theme = useTheme();
  const { x, y, yMin, yMax } = scale;
  return (
    <>
      <Line
        x1={PAD.left}
        x2={width - PAD.right}
        y1={y(yMin)}
        y2={y(yMin)}
        stroke={theme.textSecondary}
        strokeWidth={1}
      />
      {[yMin, (yMin + yMax) / 2, yMax].map((tick) => (
        <SvgText key={tick} x={PAD.left - 6} y={y(tick) + 4} fontSize={Type.micro.fontSize} fill={theme.textSecondary} textAnchor="end">
          {`${formatWeight(tick)} kg`}
        </SvgText>
      ))}
      {/* Cuts and the date connector go under the series, so the data stays on top. */}
      {cuts.map((i) => {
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
    </>
  );
}

/** Both series: each one's solid and dotted lines, then the dots of `hasDots` sessions. */
function GraphSeries({
  points,
  scale,
  hasDots,
  dotR,
}: {
  points: GraphPoint[];
  scale: GraphScale;
  hasDots: (i: number) => boolean;
  dotR: (i: number) => number;
}) {
  const theme = useTheme();
  const { x, pointY } = scale;
  return SERIES.map(({ key, color }) => {
    const d = seriesPaths(
      points.map((p, i) => [x(i), pointY(p, key)]),
      points.map((p) => p.matches),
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
              fill={p.matches ? color : theme.background}
              stroke={color}
              strokeWidth={2}
            />
          ) : null,
        )}
      </G>
    );
  });
}

/** The edge dates, unless the selected date would overlap them, and the selected date. */
function GraphDates({
  points,
  scale,
  date,
}: {
  points: GraphPoint[];
  scale: GraphScale;
  date: Selection["date"] | undefined;
}) {
  const theme = useTheme();
  const lastIndex = points.length - 1;
  return (
    <>
      {(date?.showFirst ?? true) && (
        <SvgText x={scale.x(0)} y={DATE_Y} fontSize={Type.micro.fontSize} fill={theme.textSecondary} textAnchor="start">
          {shortDate(points[0].date)}
        </SvgText>
      )}
      {(date?.showLast ?? true) && (
        <SvgText x={scale.x(lastIndex)} y={DATE_Y} fontSize={Type.micro.fontSize} fill={theme.textSecondary} textAnchor="end">
          {shortDate(points[lastIndex].date)}
        </SvgText>
      )}
      {date && (
        <SvgText x={date.center} y={DATE_Y} fontSize={Type.micro.fontSize} fontWeight="600" fill={theme.text} textAnchor="middle">
          {date.text}
        </SvgText>
      )}
    </>
  );
}

/** The selected session's two tooltips, in `SERIES` order. */
function GraphTooltips({ selection: { point, tooltips } }: { selection: Selection }) {
  const theme = useTheme();
  return SERIES.map((series, k) => (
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
      <SvgText x={tooltips.left + 7} y={tooltips.tops[k] + 12} fontSize={Type.tiny.fontSize} fill={theme.textSecondary}>
        {series.label}
      </SvgText>
      <SvgText x={tooltips.left + 7} y={tooltips.tops[k] + 25} fontSize={Type.caption.fontSize} fontWeight="600" fill={theme.text}>
        {`${formatWeight(point[series.key])} kg`}
      </SvgText>
    </G>
  ));
}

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
 * under blue. On both lines a segment is solid when both its ends `match` the
 * opened session's exercise settings, dotted otherwise. Only the viewed session is drawn as dots, bigger, in their
 * line's colour; the `selected` session's dots are drawn too.
 *
 * Only the plot area takes touches, by horizontal position alone: a tap
 * selects the nearest session, or closes when that is the `selected` one; a
 * horizontal drag selects the session nearest to where the finger came down,
 * opening its tooltips whatever was selected, then moves the selection with the
 * finger (`usePlotDrag`) and keeps the parent's tab pager still. Changes go through
 * `onSelectedChange`. The
 * `selected` session shows both tooltips with its exact weights, Heaviest
 * above its red point and Average below its blue one, each placed as for a
 * lone dot, or stacked (Heaviest above Average) when its points are close or
 * the two boxes would overlap or cover the other dot (`tooltipLayout`).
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
  const [width, setWidth] = useState(0);
  const dense = points.length > DENSE_SESSIONS;
  const selected = dense ? null : (selectedProp ?? null);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const timeline = layoutTimeline(points.map((p) => Date.parse(p.date)), { cut: !dense, cutMinDays });
  const scale = graphScale(points, timeline.x, plotW);
  const dotR = (i: number) => (i === currentIndex ? CURRENT_DOT_R : DOT_R);
  const hasDots = (i: number) => i === currentIndex || i === selected;
  /** The session horizontally nearest to `px`, in plot-area coordinates. */
  const nearest = (px: number) => nearestIndex(timeline.x, plotW > 0 ? px / plotW : 0);
  const drag = usePlotDrag({ selected, nearest, onSelectedChange });
  const selection = selectionLayout(points, selected, scale, dotR, width);

  return (
    <View style={styles.graph}>
      <GraphLegend />
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.box}>
        {width > 0 && (
          // Ignores touches, so outside the plot area they reach the parent.
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            <GraphAxes scale={scale} width={width} cuts={timeline.cuts} date={selection?.date} />
            <GraphSeries points={points} scale={scale} hasDots={hasDots} dotR={dotR} />
            <GraphDates points={points} scale={scale} date={selection?.date} />
            {/* Drawn last so they sit over the lines, dots and date connector. */}
            {selection && <GraphTooltips selection={selection} />}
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
              style={[styles.plot, { width: plotW, height: PLOT_H }]}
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
    borderRadius: Radius.pill,
  },
  legendLabel: {
    ...Type.caption,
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
    ...Type.caption,
  },
});
