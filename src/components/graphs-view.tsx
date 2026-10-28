import { useMemo } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { ProgressGraph, type GraphPoint } from "@/components/progress-graph";
import { Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { getExerciseHistory } from "@/services/tracking";
import type { ExerciseProgressPoint, SessionReplay } from "@/services/types";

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

/** Graphs tab: one progress graph per exercise, in a vertical list. */
export function GraphsView({ replay, startedAt }: GraphsViewProps) {
  const graphs = useMemo(
    () =>
      replay.exercises.map((ex) => ({
        name: ex.name,
        points: aggregateHistory(getExerciseHistory(replay.planId, ex.exerciseId), replay.planId),
      })),
    [replay],
  );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {graphs.map((graph, i) => (
        <ThemedView key={i} type="backgroundElement" style={styles.card}>
          <ThemedText style={styles.name}>{graph.name}</ThemedText>
          {graph.points.length === 0 ? (
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              No recorded weights yet
            </ThemedText>
          ) : (
            <ProgressGraph
              points={graph.points}
              currentIndex={startedAt ? graph.points.findIndex((p) => p.own && p.date === startedAt) : -1}
            />
          )}
        </ThemedView>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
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
