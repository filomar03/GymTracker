import { Fragment, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { ChoiceChips } from "@/components/choice-chips";
import { DENSE_SESSIONS, ProgressGraph } from "@/components/progress-graph";
import { Accent, Spacing, Type, Radius } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useExerciseGraphs } from "@/hooks/use-exercise-graphs";
import type { ExerciseSettings, SessionReplay } from "@/services/types";
import { settingsParts } from "@/utils/exercise-wording";
import { entryMessage, type ExerciseMatch } from "@/utils/graph-points";
import { CUT_MIN_DAYS, CUT_MIN_OPTIONS } from "@/utils/graph-time";

/** The two ways of picking the sessions a graph plots, Strict first (the default). */
const MATCH_OPTIONS: ExerciseMatch[] = ["strict", "flexible"];
const MATCH_LABELS: Record<ExerciseMatch, string> = { strict: "Strict", flexible: "Flexible" };

/** The widths a graph's window can have, in calendar months. */
const BUDGET_OPTIONS = [1, 2, 3, 6, 12];
const DEFAULT_BUDGET = 6;

export interface GraphsViewProps {
  replay: SessionReplay;
  /** ISO start time of the viewed session, used to mark its point. */
  startedAt?: string;
}

/** The three choices above the list. */
function GraphControls({
  match,
  budget,
  cutMinDays,
  onMatchChange,
  onBudgetChange,
  onCutMinDaysChange,
}: {
  match: ExerciseMatch;
  budget: number;
  cutMinDays: number;
  onMatchChange: (match: ExerciseMatch) => void;
  onBudgetChange: (months: number) => void;
  onCutMinDaysChange: (days: number) => void;
}) {
  return (
    <View style={styles.controls}>
      <ChoiceChips
        label="Exercise match"
        options={MATCH_OPTIONS}
        value={match}
        format={(option) => MATCH_LABELS[option]}
        onChange={onMatchChange}
      />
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
 * "3 sets · 8 reps · RIR 2 · rest 60 s" for `shown`, each value that differs
 * from `reference` in bold accent (not colour alone).
 */
function SettingsLine({ shown, reference }: { shown: ExerciseSettings; reference: ExerciseSettings }) {
  return (
    <ThemedText themeColor="textSecondary" style={styles.settings} testID="graph-settings">
      {settingsParts(shown).map(({ key, text }, i) => (
        <Fragment key={key}>
          {i > 0 && " · "}
          {shown[key] === reference[key] ? text : <ThemedText style={[styles.settings, styles.differs]}>{text}</ThemedText>}
        </Fragment>
      ))}
    </ThemedText>
  );
}

/**
 * Graphs tab: one progress graph per exercise, in a vertical list. Each graph
 * has at most one session's tooltips open, and several graphs can at once;
 * tapping a card outside its plot area closes its graph's, tapping between the
 * cards closes every graph's. Above the list, all reset whenever the view
 * mounts: the exercise match (Strict) plots, from the whole plan chain, only
 * what was recorded with the opened session's settings for that exercise, and
 * Flexible every session of it; the period (the budget) is the width of each
 * graph's own window (`useExerciseGraphs`); the minimum cut is the shortest
 * pause a graph can cut. Under each exercise's name a settings line shows the
 * opened session's settings, or the selected session's with what differs
 * highlighted.
 */
export function GraphsView({ replay, startedAt }: GraphsViewProps) {
  // The selected session of each graph, by graph index; missing or null when closed.
  const [selected, setSelected] = useState<Record<number, number | null>>({});
  const [match, setMatch] = useState<ExerciseMatch>("strict");
  const [budget, setBudget] = useState(DEFAULT_BUDGET);
  const [cutMinDays, setCutMinDays] = useState(CUT_MIN_DAYS);
  const graphs = useExerciseGraphs(replay, budget, match, startedAt);

  return (
    <View style={styles.view}>
      <GraphControls
        match={match}
        budget={budget}
        cutMinDays={cutMinDays}
        onMatchChange={(next) => {
          setMatch(next);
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
            const { points } = graph;
            const message = entryMessage(graph.hasHistory, points.length, match);
            // A dense graph has no selection: its line keeps the opened session's settings.
            const selectedPoint =
              message === null && points.length <= DENSE_SESSIONS ? points[selected[i] ?? -1] : undefined;
            return (
              // Taps on the card outside the plot area close only this graph's tooltips.
              <Pressable key={i} accessible={false} onPress={() => setSelected((cur) => ({ ...cur, [i]: null }))}>
                <ThemedView type="backgroundElement" style={styles.card}>
                  <View style={styles.heading}>
                    <ThemedText style={styles.name}>{graph.name}</ThemedText>
                    <SettingsLine shown={selectedPoint?.settings ?? graph.settings} reference={graph.settings} />
                  </View>
                  {message !== null ? (
                    <ThemedText themeColor="textSecondary" style={styles.empty}>
                      {message}
                    </ThemedText>
                  ) : (
                    <ProgressGraph
                      points={points}
                      currentIndex={
                        startedAt ? points.findIndex((p) => p.planVersionId === replay.planId && p.date === startedAt) : -1
                      }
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
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  heading: {
    gap: Spacing.half,
  },
  name: {
    ...Type.subheading,
    fontWeight: "600",
  },
  settings: {
    ...Type.label,
  },
  differs: {
    color: Accent,
    fontWeight: "700",
  },
  empty: {
    ...Type.label,
  },
});
