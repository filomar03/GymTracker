import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { Spacing } from "@/constants/theme";
import { attempt, showDialog } from "@/components/dialog";
import { PrimaryButton } from "@/components/primary-button";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/hooks/use-theme";
import type { SessionReplay } from "@/services/types";
import { updateAt } from "@/utils/array";
import { formatWeight, parseWeight } from "@/utils/weight";

/** What changed in edit mode; `exercise` is the 0-based index in plan order. */
export interface ReplayChanges {
  sets: { exercise: number; setIdx: number; reps?: number; weight?: number }[];
  feedback: { exercise: number; text: string | null }[];
}

export interface ReplayViewProps {
  replay: SessionReplay;
  /** Receives only the changed values; may throw (the view shows the message). */
  onSave: (changes: ReplayChanges) => void;
  /** Delete tapped (read-only mode only); the host confirms and deletes. */
  onDelete: () => void;
}

interface DraftSet {
  reps: string;
  weight: string;
}

interface DraftExercise {
  feedback: string;
  sets: DraftSet[];
}

/** One entry per exercise, in plan order. */
type Draft = DraftExercise[];

export function toDraft(replay: SessionReplay): Draft {
  return replay.exercises.map((ex) => ({
    feedback: ex.feedback ?? "",
    sets: ex.sets.map((set) => ({
      reps: String(set.reps),
      // Unrounded, so an untouched field never reads as a change.
      weight: String(set.weight),
    })),
  }));
}

/** Parses and diffs the draft; returns an error message or the changes. */
export function diff(replay: SessionReplay, draft: Draft): ReplayChanges | string {
  const changes: ReplayChanges = { sets: [], feedback: [] };
  for (let e = 0; e < replay.exercises.length; e++) {
    const ex = replay.exercises[e];
    for (let s = 0; s < ex.sets.length; s++) {
      const set = ex.sets[s];
      const d = draft[e].sets[s];
      const entry: ReplayChanges["sets"][number] = { exercise: e, setIdx: set.setIdx };
      const reps = Number(d.reps.trim());
      if (d.reps.trim() === "" || !Number.isInteger(reps) || reps < 0) {
        return `${ex.name}, set ${set.setIdx}: reps must be a whole number of at least 0.`;
      }
      if (reps !== set.reps) entry.reps = reps;
      const weight = parseWeight(d.weight);
      if (weight === null) {
        return `${ex.name}, set ${set.setIdx}: weight must be a number of at least 0.`;
      }
      if (weight !== set.weight) entry.weight = weight;
      if (entry.reps !== undefined || entry.weight !== undefined) changes.sets.push(entry);
    }
    const text = draft[e].feedback;
    const feedback = text.trim() === "" ? null : text;
    if (feedback !== ex.feedback) changes.feedback.push({ exercise: e, text: feedback });
  }
  return changes;
}

/**
 * Replay tab: the session's exercises, read-only. Edit swaps reps, weight
 * and feedback for inputs held in a local draft; Save validates and reports
 * the changes, Cancel drops the draft. Delete, beside Edit, is only offered
 * while read-only and is delegated to `onDelete`.
 */
export function ReplayView({ replay, onSave, onDelete }: ReplayViewProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<Draft | null>(null);
  const editing = draft !== null;

  const patchExercise = (e: number, patch: (ex: DraftExercise) => Partial<DraftExercise>) =>
    setDraft((d) => d && updateAt(d, e, (ex) => ({ ...ex, ...patch(ex) })));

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
                    value={draft[e].sets[s].reps}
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
                  value={draft[e].sets[s].weight}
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
              value={draft[e].feedback}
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
