import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";

import { ChoiceChips } from "@/components/choice-chips";
import { ProgressGraph, type GraphPoint } from "@/components/progress-graph";
import { Accent, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { getExerciseHistory, getLatestExerciseSessionStart, hasExerciseHistory } from "@/services/tracking";
import type { ExerciseProgressPoint, SessionReplay } from "@/services/types";
import { addMonths, localDaysRange, lookaheadEnd, startOfLocalDay, type UtcRange } from "@/utils/date";
import { CUT_MIN_DAYS, CUT_MIN_OPTIONS } from "@/utils/graph-time";

/** The widths a graph's window can have, in calendar months. */
const BUDGET_OPTIONS = [1, 2, 3, 6, 12];
const DEFAULT_BUDGET = 6;

/**
 * The window of an exercise's graph, `budget` calendar months wide: it ends
 * on the day of the exercise's latest completed session started after the
 * opened one and at most half the budget later, or on the opened session's
 * own day (today when unknown).
 */
function graphWindow(planId: number, exerciseId: number, budget: number, startedAt?: string): UtcRange {
  const start = startedAt ? new Date(startedAt) : new Date();
  const latest = getLatestExerciseSessionStart(
    planId,
    exerciseId,
    startedAt ?? start.toISOString(),
    lookaheadEnd(start, budget).toISOString(),
  );
  const to = startOfLocalDay(latest ? new Date(latest) : start);
  return localDaysRange(addMonths(to, -budget), to);
}

/** What an exercise's entry shows instead of a graph, or null when it has a graph. */
function entryMessage(hasHistory: boolean, plotted: number, includeOther: boolean): string | null {
  if (!hasHistory) return "No recorded weights yet";
  if (plotted === 0) {
    return includeOther ? "No recorded weights in this period" : "No recorded weights on this version in this period";
  }
  return plotted === 1 ? "Not enough data" : null;
}

/**
 * One point per session (average and heaviest recorded weight), oldest
 * first. Points of the same plan version and start time are one session.
 */
export function aggregateHistory(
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
 * cards closes every graph's. Above the list, all reset whenever the view
 * mounts: the "Include other versions" switch (on) plots the whole plan chain,
 * and off, each graph plots only the sessions of the viewed session's own plan
 * version; the period (the budget) is the width of each graph's own window
 * (`graphWindow`); the minimum cut is the shortest pause a graph can cut.
 */
export function GraphsView({ replay, startedAt }: GraphsViewProps) {
  // The selected session of each graph, by graph index; missing or null when closed.
  const [selected, setSelected] = useState<Record<number, number | null>>({});
  const [includeOther, setIncludeOther] = useState(true);
  const [budget, setBudget] = useState(DEFAULT_BUDGET);
  const [cutMinDays, setCutMinDays] = useState(CUT_MIN_DAYS);
  // Whatever the window: tells "nothing in this period" from "nothing yet".
  const hasHistory = useMemo(
    () => replay.exercises.map((ex) => hasExerciseHistory(replay.planId, ex.exerciseId)),
    [replay],
  );
  const graphs = useMemo(
    () =>
      replay.exercises.map((ex) => ({
        name: ex.name,
        points: aggregateHistory(
          getExerciseHistory(
            replay.planId,
            ex.exerciseId,
            graphWindow(replay.planId, ex.exerciseId, budget, startedAt),
          ),
          replay.planId,
        ),
      })),
    [replay, budget, startedAt],
  );

  return (
    <View style={styles.view}>
      <View style={styles.controls}>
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
        <ChoiceChips
          label="Period"
          options={BUDGET_OPTIONS}
          value={budget}
          format={(months) => `${months} mo`}
          onChange={(months) => {
            setBudget(months);
            // Point indices change with the plotted sessions.
            setSelected({});
          }}
        />
        <ChoiceChips
          label="Minimum cut"
          options={CUT_MIN_OPTIONS}
          value={cutMinDays}
          format={(days) => `${days} d`}
          onChange={(days) => {
            setCutMinDays(days);
            setSelected({});
          }}
        />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Not accessible itself, so screen readers still reach the cards. */}
        <Pressable accessible={false} onPress={() => setSelected({})} style={styles.content}>
          {graphs.map((graph, i) => {
            const points = includeOther ? graph.points : graph.points.filter((p) => p.own);
            const message = entryMessage(hasHistory[i], points.length, includeOther);
            return (
              // Taps on the card outside the plot area close only this graph's tooltips.
              <Pressable key={i} accessible={false} onPress={() => setSelected((cur) => ({ ...cur, [i]: null }))}>
                <ThemedView type="backgroundElement" style={styles.card}>
                  <ThemedText style={styles.name}>{graph.name}</ThemedText>
                  {message !== null ? (
                    <ThemedText themeColor="textSecondary" style={styles.empty}>
                      {message}
                    </ThemedText>
                  ) : (
                    <ProgressGraph
                      points={points}
                      currentIndex={startedAt ? points.findIndex((p) => p.own && p.date === startedAt) : -1}
                      cutMinDays={cutMinDays}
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
    paddingBottom: Spacing.two,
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
