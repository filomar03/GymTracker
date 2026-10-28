import { Fragment } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { Spacing } from "@/constants/theme";
import { RestTimer, type RestTimerStatus } from "@/components/rest-timer";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { TrackingSetRow } from "@/components/tracking-set-row";
import { useTheme } from "@/hooks/use-theme";

export interface TrackingExerciseSet {
  setIdx: number;
  reps: number;
  weight: number;
  /** Slider range. */
  range: { min: number; max: number };
  /** The rest timer after this set (every set has one, the last included). */
  timer?: {
    totalSecs: number;
    status: RestTimerStatus;
    remainingMs: number;
    canStart: boolean;
    canSkip: boolean;
  };
}

export interface TrackingExerciseProps {
  name: string;
  tips?: string | null;
  sets: TrackingExerciseSet[];
  feedback: string;
  /** `index` is the 0-based position of the set in `sets`. */
  onRepsChange: (index: number, reps: number) => void;
  onWeightChange: (index: number, weight: number) => void;
  onTimerStart: (index: number) => void;
  onTimerSkip: (index: number) => void;
  onTimerStop: (index: number) => void;
  onFeedbackChange: (text: string) => void;
  /** Editing ended: persist the current feedback. */
  onFeedbackCommit: () => void;
  onFeedbackClear: () => void;
}

/**
 * Tracking-screen exercise card: name, tips (once, when present), one row per
 * set with a rest timer after every set, and a feedback field
 * with a clear button. All values and callbacks come from props.
 */
export function TrackingExercise({
  name,
  tips,
  sets,
  feedback,
  onRepsChange,
  onWeightChange,
  onTimerStart,
  onTimerSkip,
  onTimerStop,
  onFeedbackChange,
  onFeedbackCommit,
  onFeedbackClear,
}: TrackingExerciseProps) {
  const theme = useTheme();
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.header}>
        <ThemedText style={styles.name}>{name}</ThemedText>
        {tips ? (
          <ThemedText themeColor="textSecondary" style={styles.tips}>
            {tips}
          </ThemedText>
        ) : null}
      </View>

      {sets.map((set, index) => (
        <Fragment key={set.setIdx}>
          <TrackingSetRow
            setIdx={set.setIdx}
            reps={set.reps}
            weight={set.weight}
            range={set.range}
            onRepsChange={(reps) => onRepsChange(index, reps)}
            onWeightChange={(weight) => onWeightChange(index, weight)}
          />
          {set.timer && (
            <RestTimer
              totalSecs={set.timer.totalSecs}
              status={set.timer.status}
              remainingMs={set.timer.remainingMs}
              canStart={set.timer.canStart}
              canSkip={set.timer.canSkip}
              onStart={() => onTimerStart(index)}
              onSkip={() => onTimerSkip(index)}
              onStop={() => onTimerStop(index)}
            />
          )}
        </Fragment>
      ))}

      <View style={styles.feedbackRow}>
        <TextInput
          value={feedback}
          onChangeText={onFeedbackChange}
          onEndEditing={onFeedbackCommit}
          placeholder="Feedback"
          placeholderTextColor={theme.textSecondary}
          multiline
          style={[
            styles.feedbackInput,
            { color: theme.text, borderColor: theme.textSecondary },
          ]}
        />
        <Pressable
          accessibilityLabel={`Clear feedback for ${name}`}
          disabled={feedback === ""}
          onPress={onFeedbackClear}
          style={({ pressed }) => [
            styles.clearButton,
            { borderColor: theme.textSecondary },
            (pressed || feedback === "") && { opacity: 0.4 },
          ]}
        >
          <ThemedText themeColor="textSecondary" style={styles.clearLabel}>
            Clear
          </ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
  },
  name: {
    fontSize: 18,
    fontWeight: "600",
  },
  tips: {
    fontSize: 14,
  },
  feedbackRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.two,
  },
  feedbackInput: {
    flex: 1,
    fontSize: 16,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    minHeight: 40,
  },
  clearButton: {
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
  },
  clearLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
});
