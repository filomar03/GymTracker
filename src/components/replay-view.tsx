import { StyleSheet, View } from "react-native";

import { DateTimeField } from "@/components/date-time-field";
import { FilledInput } from "@/components/filled-input";
import { KeyboardScrollView } from "@/components/keyboard-scroll-view";
import { StepButton } from "@/components/step-button";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Radius, Spacing, Type } from "@/constants/theme";
import type { ReplayEdit } from "@/hooks/use-replay-edit";
import type { SessionReplay } from "@/services/types";
import { updateAt } from "@/utils/array";
import { pickedInstant, type DraftExercise, type DraftSet } from "@/utils/replay-draft";
import { formatWeight } from "@/utils/weight";

export interface ReplayViewProps {
  replay: SessionReplay;
  /** The edit state, held by the screen so its app bar can offer Edit, Save and Cancel. */
  edit: ReplayEdit;
}

/**
 * Replay tab: the session's exercises, read-only. While `edit` is editing it
 * swaps reps, weight and feedback for filled inputs and adds the session's
 * start and end as picker fields (the start alone for the session in
 * progress), all held in the local draft. Starting,
 * saving, cancelling and deleting are the screen's app-bar actions.
 */
export function ReplayView({ replay, edit }: ReplayViewProps) {
  const { draft, setDraft } = edit;

  const patchExercise = (e: number, patch: (ex: DraftExercise) => Partial<DraftExercise>) =>
    setDraft((d) => d && { ...d, exercises: updateAt(d.exercises, e, (ex) => ({ ...ex, ...patch(ex) })) });

  const patchSet = (e: number, s: number, patch: (set: DraftSet) => Partial<DraftSet>) =>
    patchExercise(e, (ex) => ({ sets: updateAt(ex.sets, s, (set) => ({ ...set, ...patch(set) })) }));

  const stepReps = (e: number, s: number, delta: number) =>
    patchSet(e, s, (set) => ({ reps: String(Math.max(0, (Number(set.reps) || 0) + delta)) }));

  return (
    // Keeps the focused field above the keyboard while editing (R-KBD-1).
    <KeyboardScrollView contentContainerStyle={styles.content}>
      {draft !== null && (
        <ThemedView type="backgroundElement" style={styles.card}>
          <DateTimeField
            label="Started"
            value={draft.startedAt}
            onChange={(picked) =>
              setDraft((d) => d && { ...d, startedAt: pickedInstant(replay.startedAt, picked) })
            }
          />
          {/* The session in progress has no end until it is completed. */}
          {draft.endedAt !== null && (
            <DateTimeField
              label="Ended"
              value={draft.endedAt}
              onChange={(picked) =>
                setDraft((d) => d && { ...d, endedAt: pickedInstant(replay.endedAt as string, picked) })
              }
            />
          )}
        </ThemedView>
      )}

      {replay.exercises.map((ex, e) => (
        <ThemedView key={e} type="backgroundElement" style={styles.card}>
          <ThemedText style={styles.name}>{ex.name}</ThemedText>
          {ex.sets.map((set, s) =>
            draft ? (
              <View key={set.setIdx} style={styles.setRow}>
                <ThemedText style={styles.setLabel}>Set {set.setIdx}</ThemedText>
                <View style={styles.reps}>
                  <StepButton
                    glyph="−"
                    label={`Fewer reps for set ${set.setIdx} of ${ex.name}`}
                    onPress={() => stepReps(e, s, -1)}
                  />
                  <FilledInput
                    value={draft.exercises[e].sets[s].reps}
                    onChangeText={(reps) => patchSet(e, s, () => ({ reps }))}
                    keyboardType="number-pad"
                    accessibilityLabel={`Reps for set ${set.setIdx} of ${ex.name}`}
                    style={styles.repsInput}
                  />
                  <StepButton
                    glyph="+"
                    label={`More reps for set ${set.setIdx} of ${ex.name}`}
                    onPress={() => stepReps(e, s, 1)}
                  />
                </View>
                <FilledInput
                  value={draft.exercises[e].sets[s].weight}
                  onChangeText={(weight) => patchSet(e, s, () => ({ weight }))}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Weight for set ${set.setIdx} of ${ex.name}`}
                  style={styles.weightInput}
                />
                <ThemedText style={styles.detail}>kg</ThemedText>
              </View>
            ) : (
              <ThemedText key={set.setIdx} style={styles.detail}>
                {/* 0 reps is a skipped set: its stored weight was never lifted. */}
                {set.reps === 0
                  ? `Set ${set.setIdx} · Skipped`
                  : `Set ${set.setIdx} · ${set.reps} reps · ${formatWeight(set.weight)} kg`}
              </ThemedText>
            ),
          )}
          {draft ? (
            <FilledInput
              value={draft.exercises[e].feedback}
              onChangeText={(feedback) => patchExercise(e, () => ({ feedback }))}
              multiline
              placeholder="Feedback"
              accessibilityLabel={`Feedback for ${ex.name}`}
              style={styles.feedbackInput}
            />
          ) : ex.feedback ? (
            <ThemedText themeColor="textSecondary" style={[styles.detail, styles.feedback]}>
              {ex.feedback}
            </ThemedText>
          ) : null}
        </ThemedView>
      ))}
    </KeyboardScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  card: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  name: {
    ...Type.subheading,
  },
  detail: {
    ...Type.label,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  setLabel: {
    width: Spacing.six - Spacing.two,
    ...Type.label,
  },
  reps: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
  },
  repsInput: {
    width: Spacing.six - Spacing.three,
    textAlign: "center",
    paddingHorizontal: Spacing.one,
  },
  weightInput: {
    flex: 1,
    textAlign: "right",
  },
  feedback: {
    marginTop: Spacing.one,
  },
  feedbackInput: {
    marginTop: Spacing.one,
  },
});
