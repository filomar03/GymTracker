import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G, Line, Text as SvgText } from "react-native-svg";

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
}

const HEIGHT = 180;
const PAD = { left: 52, right: 12, top: 12, bottom: 28 };
/** Average line (the app accent). */
const BLUE = "#3c87f7";
/** Heaviest-weight line. */
const RED = "#e5484d";
/** Viewed-session marker and dots (amber, readable on light and dark). */
const YELLOW = "#f5b301";
/** Red is drawn this many px higher so it stays visible where it equals blue. */
const RED_OFFSET = 3;

/** The two series, drawn in this order: red first so blue stays on top. */
const SERIES = [
  { key: "max", color: RED, label: "Heaviest", offset: RED_OFFSET },
  { key: "average", color: BLUE, label: "Average", offset: 0 },
] as const;

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/**
 * Presentational line graph (x: sessions, equally spaced; y: weight in kg)
 * with two lines, red for the heaviest weight and blue for the average, and a
 * legend. The y axis starts at 0 kg, drawn as the baseline, and tops out at
 * the heaviest weight; red is drawn `RED_OFFSET` px high so it never hides
 * under blue. On both lines a segment is solid when both its ends are `own`,
 * dotted otherwise. The viewed session is marked in yellow: normal-size dots on
 * both lines, a vertical line behind the series and a legend entry. No touch
 * handlers, so vertical drags scroll the parent list.
 */
export function ProgressGraph({ points, currentIndex }: ProgressGraphProps) {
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
        {currentIndex >= 0 && (
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: YELLOW }]} />
            <ThemedText themeColor="textSecondary" style={styles.legendLabel}>
              Current session
            </ThemedText>
          </View>
        )}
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
            {currentIndex >= 0 && (
              <Line
                x1={x(currentIndex)}
                x2={x(currentIndex)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                stroke={YELLOW}
                strokeWidth={1}
              />
            )}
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
                    r={3.5}
                    fill={i === currentIndex ? YELLOW : p.own ? color : theme.background}
                    stroke={i === currentIndex ? YELLOW : color}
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
