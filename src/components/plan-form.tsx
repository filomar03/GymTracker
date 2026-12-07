import { useCallback, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { attempt, showDialog } from "@/components/dialog";
import { ActionFooter } from "@/components/action-footer";
import { FilledInput } from "@/components/filled-input";
import { ExerciseRow } from "@/components/exercise-row";
import { KeyboardScrollView } from "@/components/keyboard-scroll-view";
import { PrimaryButton } from "@/components/primary-button";
import { ThemedText } from "@/components/themed-text";
import { Spacing, Radius } from "@/constants/theme";
import { useReorderDrag } from "@/hooks/use-reorder-drag";
import { useTheme } from "@/hooks/use-theme";
import type { PlanInput } from "@/services/types";
import { getExerciseSliderStep } from "@/services/workout";
import { moveItem, updateAt } from "@/utils/array";
import { blankExercise, draftToPlanInput, type DraftExercise } from "@/utils/plan-draft";

export interface PlanFormProps {
  /** Title to prefill; read once on mount. */
  initialTitle?: string;
  /** Rows to prefill; read once on mount. Defaults to one blank row. */
  initialExercises?: DraftExercise[];
  /** Label of the bottom save button. */
  saveLabel: string;
  /** Persist the plan. An Error thrown here is shown in an alert. */
  onSubmit: (input: PlanInput) => void;
}

/**
 * Plan form shared by the create and edit screens: a title field
 * (placeholder only), an editable exercise list (add, remove, drag to
 * reorder), and a Save that hands the plan to `onSubmit`. Form fields are
 * strings; the service owns validation, and the only form-side rule is that
 * a plan needs at least one exercise. Committing a row's name prefills its
 * slider step from the stored exercise of that name, unless the user typed
 * one. Dragging is `useReorderDrag`'s.
 */
export function PlanForm({
  initialTitle = "",
  initialExercises,
  saveLabel,
  onSubmit,
}: PlanFormProps) {
  const theme = useTheme();
  const [title, setTitle] = useState(initialTitle);
  const [exercises, setExercises] = useState<DraftExercise[]>(
    () => initialExercises ?? [blankExercise()],
  );
  // Stable, as `useReorderDrag` requires.
  const moveExercise = useCallback((from: number, to: number) => {
    setExercises((prev) => moveItem(prev, from, to));
  }, []);
  const { isDragging, forgetRow, rowProps } = useReorderDrag(exercises.length, moveExercise);

  const patchExercise = useCallback((index: number, patch: Partial<DraftExercise>) => {
    setExercises((prev) => updateAt(prev, index, (ex) => ({ ...ex, ...patch })));
  }, []);

  // A committed name that matches a stored exercise prefills the row's slider
  // step with that exercise's, unless the user typed a step in the row.
  const commitName = useCallback((index: number, name: string) => {
    const stored = getExerciseSliderStep(name);
    if (stored === undefined) return;
    setExercises((prev) =>
      updateAt(prev, index, (ex) =>
        ex.sliderStepEdited ? ex : { ...ex, sliderStep: String(stored) },
      ),
    );
  }, []);

  // Adding/removing is frozen while a drag is in flight: the drag's slot
  // math assumes a stable list.
  const addExercise = useCallback(() => {
    if (isDragging()) return;
    setExercises((prev) => [...prev, blankExercise()]);
  }, [isDragging]);

  const deleteExercise = useCallback((index: number) => {
    if (isDragging()) return;
    forgetRow(index);
    setExercises((prev) => prev.filter((_, i) => i !== index));
  }, [isDragging, forgetRow]);

  // Set once a save succeeds: the screen is leaving, and a second press
  // landing before it unmounts must not save again.
  const saved = useRef(false);
  const handleSave = useCallback(() => {
    if (saved.current) return;
    if (exercises.length === 0) {
      // A courtesy check before any service call; the service is the authority.
      showDialog("A plan needs at least one exercise");
      return;
    }
    const input = draftToPlanInput(title, exercises);
    if (attempt("Could not save plan", () => onSubmit(input))) saved.current = true;
  }, [title, exercises, onSubmit]);

  return (
    <View style={styles.screen}>
      {/* Keeps the focused field above the keyboard (R-KBD-1). */}
      <KeyboardScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <FilledInput
          value={title}
          onChangeText={setTitle}
          placeholder="Plan name"
          variant="heading"
          fill="backgroundElement"
        />

        <View style={styles.list}>
          {exercises.map((ex, index) => (
            <ExerciseRow
              key={index}
              value={ex}
              onChange={(patch) => patchExercise(index, patch)}
              onNameCommit={() => commitName(index, ex.name)}
              onDelete={() => deleteExercise(index)}
              index={index}
              {...rowProps(index)}
            />
          ))}
        </View>

        <Pressable
          accessibilityLabel="Add exercise"
          onPress={addExercise}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: theme.backgroundElement },
            pressed && { opacity: 0.6 },
          ]}
        >
          <ThemedText style={styles.buttonLabel}>Add exercise</ThemedText>
        </Pressable>
      </KeyboardScrollView>
      <ActionFooter>
        <PrimaryButton label={saveLabel} onPress={handleSave} />
      </ActionFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  list: {
    gap: Spacing.two,
  },
  addButton: {
    borderRadius: Radius.medium,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    alignItems: "center",
  },
  buttonLabel: {
    fontWeight: "600",
  },
});
