import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { Spacing } from "@/constants/theme";
import { DateTimeField } from "@/components/date-time-field";
import { attempt, showDialog } from "@/components/dialog";
import { PrimaryButton } from "@/components/primary-button";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { showToast } from "@/components/toast";
import { useTheme } from "@/hooks/use-theme";
import type { ReplayChanges, SessionReplay } from "@/services/types";
import { updateAt } from "@/utils/array";
import {
  dateProblem,
  diff,
  pickedInstant,
  toDraft,
  type Draft,
  type DraftExercise,
  type DraftSet,
} from "@/utils/replay-draft";
import { formatWeight } from "@/utils/weight";

export interface ReplayViewProps {
  replay: SessionReplay;
  /** Receives only the changed values; may throw (the view shows the message). */
  onSave: (changes: ReplayChanges) => void;
  /** Delete tapped (read-only mode only); the host confirms and deletes. */
  onDelete: () => void;
}

/**
 * Replay tab: the session's exercises, read-only. Edit swaps reps, weight
 * and feedback for inputs, and adds the session's start and end as picker
 * fields, all held in a local draft; Save validates and reports the changes,
 * Cancel drops the draft. Delete, beside Edit, is only offered while read-only
 * and is delegated to `onDelete`.
 */
export function ReplayView({ replay, onSave, onDelete }: ReplayViewProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<Draft | null>(null);
  const editing = draft !== null;

  const patchExercise = (e: number, patch: (ex: DraftExercise) => Partial<DraftExercise>) =>
    setDraft((d) => d && { ...d, exercises: updateAt(d.exercises, e, (ex) => ({ ...ex, ...patch(ex) })) });

  const patchSet = (e: number, s: number, patch: (set: DraftSet) => Partial<DraftSet>) =>
    patchExercise(e, (ex) => ({ sets: updateAt(ex.sets, s, (set) => ({ ...set, ...patch(set) })) }));

  const stepReps = (e: number, s: number, delta: number) =>
    patchSet(e, s, (set) => ({ reps: String(Math.max(0, (Number(set.reps) || 0) + delta)) }));

  const save = () => {
    if (!draft) return;
    const result = diff(replay, draft);
    if (typeof result === "string") {
      showDialog("Invalid value", result);
      return;
    }
    const problem = dateProblem(replay, draft);
    if (problem !== null) {
      showToast(problem);
      return;
    }
    if (attempt("Could not save session", () => onSave(result))) setDraft(null);
  };

  const inputStyle = [styles.input, { color: theme.text, borderColor: theme.textSecondary }];

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.actions}>
        {editing ? (
          <>
            <Pressable accessibilityLabel="Cancel" onPress={() => setDraft(null)} style={styles.action}>
              <ThemedText type="link">Cancel</ThemedText>
            </Pressable>
            <PrimaryButton label="Save" onPress={save} style={styles.compact} />
          </>
        ) : (
          <>
            <Pressable accessibilityLabel="Delete" onPress={onDelete} style={styles.action}>
              <ThemedText type="link" themeColor="destructive">
                Delete
              </ThemedText>
            </Pressable>
            <PrimaryButton label="Edit" onPress={() => setDraft(toDraft(replay))} style={styles.compact} />
          </>
        )}
      </View>

      {draft !== null && draft.endedAt !== null && (
        <ThemedView type="backgroundElement" style={styles.card}>
          <DateTimeField
            label="Started"
            value={draft.startedAt}
            onChange={(picked) =>
              setDraft((d) => d && { ...d, startedAt: pickedInstant(replay.startedAt, picked) })
            }
          />
          <DateTimeField
            label="Ended"
            value={draft.endedAt}
            onChange={(picked) =>
              setDraft((d) => d && { ...d, endedAt: pickedInstant(replay.endedAt as string, picked) })
            }
          />
        </ThemedView>
      )}

      {replay.exercises.map((ex, e) => (
        <ThemedView key={e} type="backgroundElement" style={styles.card}>
          <ThemedText style={styles.name}>{ex.name}</ThemedText>
          {ex.sets.map((set, s) =>
            editing ? (
              <View key={set.setIdx} style={styles.setRow}>
                <ThemedText style={styles.setLabel}>Set {set.setIdx}</ThemedText>
                <View style={styles.reps}>
                  <Pressable
                    accessibilityLabel={`Fewer reps for set ${set.setIdx} of ${ex.name}`}
                    onPress={() => stepReps(e, s, -1)}
                    style={[styles.step, { borderColor: theme.textSecondary }]}
                  >
                    <ThemedText>−</ThemedText>
                  </Pressable>
                  <TextInput
                    value={draft.exercises[e].sets[s].reps}
                    onChangeText={(reps) => patchSet(e, s, () => ({ reps }))}
                    keyboardType="number-pad"
                    accessibilityLabel={`Reps for set ${set.setIdx} of ${ex.name}`}
                    style={[...inputStyle, styles.repsInput]}
                  />
                  <Pressable
                    accessibilityLabel={`More reps for set ${set.setIdx} of ${ex.name}`}
                    onPress={() => stepReps(e, s, 1)}
                    style={[styles.step, { borderColor: theme.textSecondary }]}
                  >
                    <ThemedText>+</ThemedText>
                  </Pressable>
                </View>
                <TextInput
                  value={draft.exercises[e].sets[s].weight}
                  onChangeText={(weight) => patchSet(e, s, () => ({ weight }))}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Weight for set ${set.setIdx} of ${ex.name}`}
                  style={[...inputStyle, styles.weightInput]}
                />
                <ThemedText style={styles.detail}>kg</ThemedText>
              </View>
            ) : (
              <ThemedText key={set.setIdx} style={styles.detail}>
                {`Set ${set.setIdx} · ${set.reps} reps · ${formatWeight(set.weight)} kg`}
              </ThemedText>
            ),
          )}
          {editing ? (
            <TextInput
              value={draft.exercises[e].feedback}
              onChangeText={(feedback) => patchExercise(e, () => ({ feedback }))}
              multiline
              placeholder="Feedback"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel={`Feedback for ${ex.name}`}
              style={[...inputStyle, styles.feedbackInput]}
            />
          ) : ex.feedback ? (
            <ThemedText themeColor="textSecondary" style={[styles.detail, styles.feedback]}>
              {ex.feedback}
            </ThemedText>
          ) : null}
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
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: Spacing.three,
  },
  action: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
  },
  compact: {
    paddingVertical: Spacing.one,
  },
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  name: {
    fontSize: 18,
    fontWeight: "600",
  },
  detail: {
    fontSize: 14,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  setLabel: {
    width: 52,
    fontSize: 14,
  },
  reps: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
  },
  step: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    fontSize: 14,
  },
  repsInput: {
    width: 48,
    textAlign: "center",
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
    minHeight: 40,
  },
});
