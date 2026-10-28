import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";

import { Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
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
  /** Oldest first. */
  points: GraphPoint[];
  /** Index of the viewed session in `points`, or -1 when it has none. */
  currentIndex: number;
  /** The dot (or both dots of a session) whose tooltip is open, or null. */
  selected?: GraphSelection | null;
  /** Called with the tapped dot; the parent decides whether it toggles off. */
  onSelect?: (selection: GraphSelection) => void;
}

export type SeriesKey = "max" | "average";

/**
 * A tapped dot: its point index and line, or "both" when the session's two
 * dots are too close to tap separately (`BOTH_WITHIN`).
 */
export interface GraphSelection {
  point: number;
  series: SeriesKey | "both";
}

const HEIGHT = 180;
const PAD = { left: 52, right: 12, top: 12, bottom: 28 };
/** Average line (the app accent). */
const BLUE = "#3c87f7";
/** Heaviest-weight line. */
const RED = "#e5484d";
/** Dot radius, and the bigger one for the viewed session. */
const DOT_R = 3.5;
const CURRENT_DOT_R = 6;
/** Invisible tap target around every dot. */
const HIT_R = 12;
/** Dots of a session closer than this (px) both open their tooltip on a tap. */
const BOTH_WITHIN = 2 * HIT_R;
/** One tooltip box; a pair is stacked `stack` px apart, `gap` px from the dot. */
const TOOLTIP = { width: 76, height: 30, stack: 4, gap: 3 };
/** Red is drawn this many px higher so it stays visible where it equals blue. */
const RED_OFFSET = 3;

/** The two series, drawn in this order: red first so blue stays on top. */
const SERIES = [
  { key: "max", color: RED, label: "Heaviest", offset: RED_OFFSET },
  { key: "average", color: BLUE, label: "Average", offset: 0 },
] as const;

/** The rectangle in which points can be plotted. */
export interface PlotArea {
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
 * Presentational line graph (x: sessions, equally spaced; y: weight in kg)
 * with two lines, red for the heaviest weight and blue for the average, and a
 * legend. The y axis starts at 0 kg, drawn as the baseline, and tops out at
 * the heaviest weight; red is drawn `RED_OFFSET` px high so it never hides
 * under blue. On both lines a segment is solid when both its ends are `own`,
 * dotted otherwise. The viewed session is marked by bigger dots in their line's
 * colour. Tapping a dot calls `onSelect`; the `selected` dot shows a tooltip
 * with its series and exact weight, next to the dot (Heaviest above it,
 * Average below it). When a session's two dots are within `BOTH_WITHIN` px,
 * either one selects both, shown as Heaviest stacked above Average. Tooltips
 * are kept inside the plot area (`placeTooltips`). Dots only handle taps, so
 * vertical drags scroll the parent list.
 */
export function ProgressGraph({ points, currentIndex, selected, onSelect }: ProgressGraphProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);

  // Fallback to 1 so an all-zero exercise still has a drawable range.
  const yMax = Math.max(...points.map((p) => p.max)) || 1;
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (w: number) => PAD.top + (1 - w / yMax) * plotH;
  const ticks = [0, yMax / 2, yMax];
  const dotR = (i: number) => (i === currentIndex ? CURRENT_DOT_R : DOT_R);

  const dotY = (p: GraphPoint, key: SeriesKey) => y(p[key]) - (key === "max" ? RED_OFFSET : 0);
  const select = (i: number, key: SeriesKey) => {
    const both = Math.abs(dotY(points[i], "average") - dotY(points[i], "max")) < BOTH_WITHIN;
    onSelect?.({ point: i, series: both ? "both" : key });
  };

  const selectedPoint = selected ? points[selected.point] : undefined;
  const tooltips = (() => {
    if (!selected || !selectedPoint) return null;
    const shown = SERIES.filter((s) => selected.series === "both" || s.key === selected.series);
    const ys = shown.map((s) => dotY(selectedPoint, s.key));
    const area = { left: PAD.left, right: width - PAD.right, top: PAD.top, bottom: HEIGHT - PAD.bottom };
    const box = placeTooltips(
      x(selected.point),
      Math.min(...ys),
      Math.max(...ys),
      dotR(selected.point),
      shown.length,
      selected.series === "average",
      area,
    );
    return { ...box, shown, point: selectedPoint };
  })();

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
          <Svg width={width} height={HEIGHT}>
            {ticks.map((tick) => (
              <G key={tick}>
                <Line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={tick === 0 ? theme.textSecondary : theme.backgroundSelected}
                  strokeWidth={1}
                />
                <SvgText x={PAD.left - 6} y={y(tick) + 4} fontSize={11} fill={theme.textSecondary} textAnchor="end">
                  {`${formatWeight(tick)} kg`}
                </SvgText>
              </G>
            ))}
            {SERIES.map(({ key, color, offset }) => (
              <G key={key}>
                {points.slice(1).map((p, i) => (
                  <Line
                    key={`s${i}`}
                    x1={x(i)}
                    y1={y(points[i][key]) - offset}
                    x2={x(i + 1)}
                    y2={y(p[key]) - offset}
                    stroke={color}
                    strokeWidth={2}
                    strokeDasharray={points[i].own && p.own ? undefined : "2,5"}
                    strokeLinecap="round"
                  />
                ))}
                {points.map((p, i) => (
                  <Circle
                    key={`p${i}`}
                    cx={x(i)}
                    cy={y(p[key]) - offset}
                    r={dotR(i)}
                    fill={p.own ? color : theme.background}
                    stroke={color}
                    strokeWidth={2}
                  />
                ))}
              </G>
            ))}
            <SvgText x={x(0)} y={HEIGHT - 8} fontSize={11} fill={theme.textSecondary} textAnchor={points.length === 1 ? "middle" : "start"}>
              {shortDate(points[0].date)}
            </SvgText>
            {points.length > 1 && (
              <SvgText x={x(points.length - 1)} y={HEIGHT - 8} fontSize={11} fill={theme.textSecondary} textAnchor="end">
                {shortDate(points[points.length - 1].date)}
              </SvgText>
            )}
            {/* Tap targets after both lines, so blue wins where dots overlap. */}
            {SERIES.map(({ key, offset }) =>
              points.map((p, i) => (
                <Circle
                  key={`h${key}${i}`}
                  cx={x(i)}
                  cy={y(p[key]) - offset}
                  r={HIT_R}
                  fill="transparent"
                  onPress={() => select(i, key)}
                />
              )),
            )}
            {/* Drawn last so they sit over the lines; SERIES order puts Heaviest on top. */}
            {tooltips && (
              <G pointerEvents="none">
                {tooltips.shown.map((series, k) => {
                  const top = tooltips.top + k * (TOOLTIP.height + TOOLTIP.stack);
                  return (
                    <G key={series.key}>
                      <Rect
                        x={tooltips.left}
                        y={top}
                        width={TOOLTIP.width}
                        height={TOOLTIP.height}
                        rx={6}
                        fill={theme.background}
                        stroke={series.color}
                        strokeWidth={1}
                      />
                      <SvgText x={tooltips.left + 7} y={top + 12} fontSize={10} fill={theme.textSecondary}>
                        {series.label}
                      </SvgText>
                      <SvgText x={tooltips.left + 7} y={top + 25} fontSize={12} fontWeight="600" fill={theme.text}>
                        {`${formatWeight(tooltips.point[series.key])} kg`}
                      </SvgText>
                    </G>
                  );
                })}
              </G>
            )}
          </Svg>
        )}
      </View>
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
});
