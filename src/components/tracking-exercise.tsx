import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { Spacing } from "@/constants/theme";
import { RestTimer, type RestTimerProps } from "@/components/rest-timer";
import { SetCarousel } from "@/components/set-carousel";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { TrackingSetRow } from "@/components/tracking-set-row";
import { useTheme } from "@/hooks/use-theme";

export interface TrackingExerciseSet {
  setIdx: number;
  reps: number;
  weight: number;
  /** Slider range and step. */
  range: { min: number; max: number; step: number };
  /** The set is completed (recorded): shown, but its controls ignore input. */
  readOnly?: boolean;
  /** The rest timer after this set (every set has one, the last included). */
  timer?: Pick<RestTimerProps, "totalSecs" | "status" | "remainingMs" | "canAct">;
}

export interface TrackingExerciseProps {
  name: string;
  tips?: string | null;
  sets: TrackingExerciseSet[];
  /** Index in `sets` of the set shown. */
  shownSet: number;
  /** An arrow was pressed: show set `index`. */
  onShownSetChange: (index: number) => void;
  feedback: string;
  /** `index` is the 0-based position of the set in `sets`. */
  onRepsChange: (index: number, reps: number) => void;
  onWeightChange: (index: number, weight: number) => void;
  onTimerStart: (index: number) => void;
  onTimerSkip: (index: number) => void;
  /** Stop the ringing alarm. */
  onTimerStop: () => void;
  onFeedbackChange: (text: string) => void;
  /** Editing ended: persist the current feedback. */
  onFeedbackCommit: () => void;
  onFeedbackClear: () => void;
}

/**
 * Tracking-screen exercise card: name, tips (once, when present), a "Set k /
 * n" header with previous / next arrows (disabled at the ends), the shown set
 * (its row and its rest timer, every set having one) in a carousel that
 * slides between sets, and a feedback field with a clear button. All values
 * and callbacks come from props; the screen owns which set is shown.
 */
export function TrackingExercise({
  name,
  tips,
  sets,
  shownSet,
  onShownSetChange,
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

      {sets.length > 0 && (
        <View style={styles.setHeader}>
          <SetArrow
            direction="previous"
            disabled={shownSet <= 0}
            onPress={() => onShownSetChange(shownSet - 1)}
          />
          <ThemedText style={styles.setTitle}>
            Set {sets[shownSet]?.setIdx ?? shownSet + 1} / {sets.length}
          </ThemedText>
          <SetArrow
            direction="next"
            disabled={shownSet >= sets.length - 1}
            onPress={() => onShownSetChange(shownSet + 1)}
          />
        </View>
      )}

      <SetCarousel
        index={shownSet}
        renderItem={(index) => {
          const set = sets[index];
          if (!set) return null;
          return (
            <View style={styles.set}>
              <TrackingSetRow
                key={set.setIdx}
                setIdx={set.setIdx}
                reps={set.reps}
                weight={set.weight}
                range={set.range}
                readOnly={set.readOnly}
                onRepsChange={(reps) => onRepsChange(index, reps)}
                onWeightChange={(weight) => onWeightChange(index, weight)}
              />
              {set.timer && (
                <RestTimer
                  {...set.timer}
                  onStart={() => onTimerStart(index)}
                  onSkip={() => onTimerSkip(index)}
                  onStop={onTimerStop}
                />
              )}
            </View>
          );
        }}
      />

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

/** A previous / next arrow of the set header. */
function SetArrow({
  direction,
  disabled,
  onPress,
}: {
  direction: "previous" | "next";
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const previous = direction === "previous";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={previous ? "Previous set" : "Next set"}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.arrow,
        { borderColor: theme.textSecondary },
        (pressed || disabled) && { opacity: 0.3 },
      ]}
    >
      <SymbolView
        name={
          previous
            ? { ios: "chevron.left", android: "chevron_left" }
            : { ios: "chevron.right", android: "chevron_right" }
        }
        size={18}
        tintColor={theme.text}
      />
    </Pressable>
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
  setHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  setTitle: {
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  set: {
    gap: Spacing.three,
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
