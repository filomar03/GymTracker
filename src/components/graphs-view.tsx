import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";

import { ProgressGraph, type GraphPoint, type GraphSelection } from "@/components/progress-graph";
import { Accent, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { getExerciseHistory } from "@/services/tracking";
import type { ExerciseProgressPoint, SessionReplay } from "@/services/types";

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
 * Graphs tab: one progress graph per exercise, in a vertical list. At most one
 * dot's tooltip (or one session's pair) is open across all graphs; tapping
 * outside any dot closes it. The "Include other versions" switch above the
 * list (on whenever the screen opens) plots the whole plan chain; off, each
 * graph plots only the sessions of the viewed session's own plan version.
 */
export function GraphsView({ replay, startedAt }: GraphsViewProps) {
  const [selected, setSelected] = useState<(GraphSelection & { graph: number }) | null>(null);
  const [includeOther, setIncludeOther] = useState(true);
  const graphs = useMemo(
    () =>
      replay.exercises.map((ex) => ({
        name: ex.name,
        points: aggregateHistory(getExerciseHistory(replay.planId, ex.exerciseId), replay.planId),
      })),
    [replay],
  );

  return (
    <View style={styles.view}>
      <View style={styles.toggle}>
        <ThemedText themeColor="textSecondary" style={styles.toggleLabel}>
          Include other versions
        </ThemedText>
        <Switch
          value={includeOther}
          onValueChange={(on) => {
            setIncludeOther(on);
            // Point indices differ between the two modes.
            setSelected(null);
          }}
          trackColor={{ true: Accent }}
          accessibilityLabel="Include other versions"
        />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Not accessible itself, so screen readers still reach the cards. */}
        <Pressable accessible={false} onPress={() => setSelected(null)} style={styles.content}>
          {graphs.map((graph, i) => {
            const points = includeOther ? graph.points : graph.points.filter((p) => p.own);
            return (
              <ThemedView key={i} type="backgroundElement" style={styles.card}>
                <ThemedText style={styles.name}>{graph.name}</ThemedText>
                {points.length === 0 ? (
                  <ThemedText themeColor="textSecondary" style={styles.empty}>
                    {graph.points.length === 0 ? "No recorded weights yet" : "No recorded weights on this version"}
                  </ThemedText>
                ) : (
                  <ProgressGraph
                    points={points}
                    currentIndex={startedAt ? points.findIndex((p) => p.own && p.date === startedAt) : -1}
                    selected={selected?.graph === i ? selected : null}
                    onSelect={({ point, series }) =>
                      setSelected((cur) =>
                        cur?.graph === i && cur.point === point && cur.series === series ? null : { graph: i, point, series },
                      )
                    }
                  />
                )}
              </ThemedView>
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
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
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
