import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";

import { DateField } from "@/components/date-field";
import { ProgressGraph, type GraphPoint } from "@/components/progress-graph";
import { Accent, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { getExerciseHistory, getLatestChainSessionStart, hasExerciseHistory } from "@/services/tracking";
import type { ExerciseProgressPoint, SessionReplay } from "@/services/types";
import { addMonths, localDaysRange, startOfLocalDay } from "@/utils/date";

/** Width of the default range, in calendar months. */
const RANGE_MONTHS = 6;
/** How far after the opened session, in calendar months, the default range may end. */
const LOOKAHEAD_MONTHS = 3;

/** A range of local calendar days, both included, as their local midnights. */
interface DayRange {
  from: Date;
  to: Date;
}

/**
 * The range a Graphs view opens with: `RANGE_MONTHS` ending on the day of
 * the chain's latest completed session started after the opened one and at
 * most `LOOKAHEAD_MONTHS` later, or on the opened session's own day (today
 * when unknown).
 */
function defaultRange(planId: number, startedAt?: string): DayRange {
  const start = startedAt ? new Date(startedAt) : new Date();
  const latest = getLatestChainSessionStart(
    planId,
    startedAt ?? start.toISOString(),
    addMonths(start, LOOKAHEAD_MONTHS).toISOString(),
  );
  const to = startOfLocalDay(latest ? new Date(latest) : start);
  return { from: addMonths(to, -RANGE_MONTHS), to };
}

/**
 * One point per session (average and heaviest recorded weight), oldest
 * first. Points of the same plan version and start time are one session.
 */
function aggregateHistory(
  history: ExerciseProgressPoint[],
  ownPlanId: number,
): GraphPoint[] {
  const points: GraphPoint[] = [];
  let lastKey = "";
  let count = 0;
  for (const h of history) {
    const key = `${h.planVersionId}@${h.date}`;
    if (key === lastKey) {
      const last = points[points.length - 1];
      count++;
      last.average += (h.weight - last.average) / count;
      last.max = Math.max(last.max, h.weight);
    } else {
      points.push({ date: h.date, average: h.weight, max: h.weight, own: h.planVersionId === ownPlanId });
      lastKey = key;
      count = 1;
    }
  }
  return points;
}

export interface GraphsViewProps {
  replay: SessionReplay;
  /** ISO start time of the viewed session, used to mark its point. */
  startedAt?: string;
}

/**
 * Graphs tab: one progress graph per exercise, in a vertical list. Each graph
 * has at most one session's tooltips open, and several graphs can at once;
 * tapping a card outside its plot area closes its graph's, tapping between the
 * cards closes every graph's. Above the list, the From / To days (the default
 * range whenever the view mounts) limit every graph to the sessions started
 * on those days or between them, and the "Include other versions" switch (on
 * whenever the view mounts) plots the whole plan chain; off, each graph plots
 * only the sessions of the viewed session's own plan version.
 */
export function GraphsView({ replay, startedAt }: GraphsViewProps) {
  // The selected session of each graph, by graph index; missing or null when closed.
  const [selected, setSelected] = useState<Record<number, number | null>>({});
  const [includeOther, setIncludeOther] = useState(true);
  const [range, setRange] = useState(() => defaultRange(replay.planId, startedAt));
  // Whatever the range: tells "nothing in this range" from "nothing yet".
  const hasHistory = useMemo(
    () => replay.exercises.map((ex) => hasExerciseHistory(replay.planId, ex.exerciseId)),
    [replay],
  );
  const graphs = useMemo(() => {
    const bounds = localDaysRange(range.from, range.to);
    return replay.exercises.map((ex) => ({
      name: ex.name,
      points: aggregateHistory(getExerciseHistory(replay.planId, ex.exerciseId, bounds), replay.planId),
    }));
  }, [replay, range]);
  const changeRange = (next: DayRange) => {
    setRange(next);
    // Point indices change with the plotted sessions.
    setSelected({});
  };

  return (
    <View style={styles.view}>
      <View style={styles.controls}>
        <View style={styles.range}>
          <DateField
            label="From"
            value={range.from}
            maximumDate={range.to}
            onChange={(from) => changeRange({ ...range, from })}
          />
          <DateField
            label="To"
            value={range.to}
            minimumDate={range.from}
            onChange={(to) => changeRange({ ...range, to })}
          />
        </View>
        <View style={styles.toggle}>
          <ThemedText themeColor="textSecondary" style={styles.toggleLabel}>
            Include other versions
          </ThemedText>
          <Switch
            value={includeOther}
            onValueChange={(on) => {
              setIncludeOther(on);
              // Point indices differ between the two modes.
              setSelected({});
            }}
            trackColor={{ true: Accent }}
            accessibilityLabel="Include other versions"
          />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Not accessible itself, so screen readers still reach the cards. */}
        <Pressable accessible={false} onPress={() => setSelected({})} style={styles.content}>
          {graphs.map((graph, i) => {
            const points = includeOther ? graph.points : graph.points.filter((p) => p.own);
            return (
              // Taps on the card outside the plot area close only this graph's tooltips.
              <Pressable key={i} accessible={false} onPress={() => setSelected((cur) => ({ ...cur, [i]: null }))}>
                <ThemedView type="backgroundElement" style={styles.card}>
                  <ThemedText style={styles.name}>{graph.name}</ThemedText>
                  {points.length === 0 ? (
                    <ThemedText themeColor="textSecondary" style={styles.empty}>
                      {!hasHistory[i]
                        ? "No recorded weights yet"
                        : includeOther
                          ? "No recorded weights in this range"
                          : "No recorded weights on this version in this range"}
                    </ThemedText>
                  ) : (
                    <ProgressGraph
                      points={points}
                      currentIndex={startedAt ? points.findIndex((p) => p.own && p.date === startedAt) : -1}
                      selected={selected[i] ?? null}
                      onSelectedChange={(point) => setSelected((cur) => ({ ...cur, [i]: point }))}
                    />
                  )}
                </ThemedView>
              </Pressable>
            );
          })}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  view: {
    flex: 1,
  },
  controls: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  range: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggleLabel: {
    fontSize: 14,
  },
  scroll: {
    flexGrow: 1,
  },
  content: {
    flexGrow: 1,
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  name: {
    fontSize: 18,
    fontWeight: "600",
  },
  empty: {
    fontSize: 14,
  },
});
