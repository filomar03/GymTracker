import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";

import { ChoiceChips } from "@/components/choice-chips";
import { ProgressGraph } from "@/components/progress-graph";
import { Accent, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useExerciseGraphs } from "@/hooks/use-exercise-graphs";
import type { SessionReplay } from "@/services/types";
import { entryMessage } from "@/utils/graph-points";
import { CUT_MIN_DAYS, CUT_MIN_OPTIONS } from "@/utils/graph-time";

/** The widths a graph's window can have, in calendar months. */
const BUDGET_OPTIONS = [1, 2, 3, 6, 12];
const DEFAULT_BUDGET = 6;

export interface GraphsViewProps {
  replay: SessionReplay;
  /** ISO start time of the viewed session, used to mark its point. */
  startedAt?: string;
}

/** The switch and the two chip rows above the list. */
function GraphControls({
  includeOther,
  budget,
  cutMinDays,
  onIncludeOtherChange,
  onBudgetChange,
  onCutMinDaysChange,
}: {
  includeOther: boolean;
  budget: number;
  cutMinDays: number;
  onIncludeOtherChange: (on: boolean) => void;
  onBudgetChange: (months: number) => void;
  onCutMinDaysChange: (days: number) => void;
}) {
  return (
    <View style={styles.controls}>
      <View style={styles.toggle}>
        <ThemedText themeColor="textSecondary" style={styles.toggleLabel}>
          Include other versions
        </ThemedText>
        <Switch
          value={includeOther}
          onValueChange={onIncludeOtherChange}
          trackColor={{ true: Accent }}
          accessibilityLabel="Include other versions"
        />
      </View>
      <ChoiceChips
        label="Period"
        options={BUDGET_OPTIONS}
        value={budget}
        format={(months) => `${months} mo`}
        onChange={onBudgetChange}
      />
      <ChoiceChips
        label="Minimum cut"
        options={CUT_MIN_OPTIONS}
        value={cutMinDays}
        format={(days) => `${days} d`}
        onChange={onCutMinDaysChange}
      />
    </View>
  );
}

/**
 * Graphs tab: one progress graph per exercise, in a vertical list. Each graph
 * has at most one session's tooltips open, and several graphs can at once;
 * tapping a card outside its plot area closes its graph's, tapping between the
 * cards closes every graph's. Above the list, all reset whenever the view
 * mounts: the "Include other versions" switch (on) plots the whole plan chain,
 * and off, each graph plots only the sessions of the viewed session's own plan
 * version; the period (the budget) is the width of each graph's own window
 * (`useExerciseGraphs`); the minimum cut is the shortest pause a graph can cut.
 */
export function GraphsView({ replay, startedAt }: GraphsViewProps) {
  // The selected session of each graph, by graph index; missing or null when closed.
  const [selected, setSelected] = useState<Record<number, number | null>>({});
  const [includeOther, setIncludeOther] = useState(true);
  const [budget, setBudget] = useState(DEFAULT_BUDGET);
  const [cutMinDays, setCutMinDays] = useState(CUT_MIN_DAYS);
  const graphs = useExerciseGraphs(replay, budget, startedAt);

  return (
    <View style={styles.view}>
      <GraphControls
        includeOther={includeOther}
        budget={budget}
        cutMinDays={cutMinDays}
        onIncludeOtherChange={(on) => {
          setIncludeOther(on);
          // Point indices differ between the two modes.
          setSelected({});
        }}
        onBudgetChange={(months) => {
          setBudget(months);
          // Point indices change with the plotted sessions.
          setSelected({});
        }}
        onCutMinDaysChange={(days) => {
          setCutMinDays(days);
          setSelected({});
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Not accessible itself, so screen readers still reach the cards. */}
        <Pressable accessible={false} onPress={() => setSelected({})} style={styles.content}>
          {graphs.map((graph, i) => {
            const points = includeOther ? graph.points : graph.points.filter((p) => p.own);
            const message = entryMessage(graph.hasHistory, points.length, includeOther);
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
