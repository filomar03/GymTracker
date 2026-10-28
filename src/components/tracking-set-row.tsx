import Slider from "@react-native-community/slider";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { formatWeight } from "@/utils/weight";

/** Slider granularity, in weight units. */
const WEIGHT_STEP = 0.5;

export interface TrackingSetRowProps {
  /** 1-based set index, shown as the label. */
  setIdx: number;
  reps: number;
  /** Current weight (0 included). */
  weight: number;
  /** Slider range. */
  range: { min: number; max: number };
  onRepsChange: (reps: number) => void;
  /**
   * Slider released, or a valid (≥ 0) weight typed on the tapped weight
   * label. The screen decides whether a typed value re-centres the range.
   */
  onWeightChange: (weight: number) => void;
}

/**
 * One set of the tracking screen: set label, reps with −/+ (min 0), and the
 * weight as a slider (live value while sliding, reported on release).
 * Tapping the weight label swaps it for a numeric field holding the current
 * weight; submit / blur reports it and returns to the label. Invalid input is
 * ignored.
 */
export function TrackingSetRow({
  setIdx,
  reps,
  weight,
  range,
  onRepsChange,
  onWeightChange,
}: TrackingSetRowProps) {
  const theme = useTheme();
  // The slider's live value while the thumb is being dragged.
  const [sliding, setSliding] = useState<number | null>(null);
  // The weight label's field text while typing.
  const [text, setText] = useState("");
  // Whether the slider's weight label is swapped for a numeric field.
  const [typing, setTyping] = useState(false);

  /** The parsed weight in `text`, or null when it is not a number ≥ 0 (0 is a valid weight). */
  const parsedText = (): number | null => {
    const value = Number(text.replace(",", "."));
    return text.trim() !== "" && Number.isFinite(value) && value >= 0
      ? value
      : null;
  };

  const startTyping = () => {
    setText(formatWeight(weight));
    setTyping(true);
  };

  // Submit and blur both fire on "done"; the `typing` guard reports once.
  const submitTyped = () => {
    if (!typing) return;
    const value = parsedText();
    if (value !== null) onWeightChange(value);
    setText("");
    setTyping(false);
  };

  const shownWeight = sliding ?? weight;

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <ThemedText style={styles.setLabel}>Set {setIdx}</ThemedText>
        <View style={styles.reps}>
          <Pressable
            accessibilityLabel={`Fewer reps for set ${setIdx}`}
            disabled={reps <= 0}
            onPress={() => onRepsChange(reps - 1)}
            style={({ pressed }) => [
              styles.stepButton,
              { borderColor: theme.textSecondary },
              (pressed || reps <= 0) && { opacity: 0.4 },
            ]}
          >
            <ThemedText style={styles.stepLabel}>−</ThemedText>
          </Pressable>
          <ThemedText style={styles.repsLabel}>{reps} reps</ThemedText>
          <Pressable
            accessibilityLabel={`More reps for set ${setIdx}`}
            onPress={() => onRepsChange(reps + 1)}
            style={({ pressed }) => [
              styles.stepButton,
              { borderColor: theme.textSecondary },
              pressed && { opacity: 0.4 },
            ]}
          >
            <ThemedText style={styles.stepLabel}>+</ThemedText>
          </Pressable>
        </View>
      </View>

      <View style={styles.weightRow}>
        {/* DEBUG: slider temporarily replaced to bisect the crash */}
        <View style={styles.slider} />
        {false && <Slider
          style={styles.slider}
          minimumValue={range.min}
          maximumValue={range.max}
          step={WEIGHT_STEP}
          value={weight}
          onValueChange={setSliding}
          onSlidingComplete={(value) => {
            setSliding(null);
            onWeightChange(value);
          }}
          minimumTrackTintColor="#3c87f7"
          maximumTrackTintColor={theme.textSecondary}
          thumbTintColor="#3c87f7"
        />}
        {typing ? (
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={submitTyped}
            onBlur={submitTyped}
            autoFocus
            selectTextOnFocus
            keyboardType="decimal-pad"
            returnKeyType="done"
            accessibilityLabel={`Weight for set ${setIdx}`}
            style={[
              styles.weightInput,
              styles.typedWeight,
              { color: theme.text, borderColor: theme.textSecondary },
            ]}
          />
        ) : (
          <Pressable
            accessibilityLabel={`Type weight for set ${setIdx}`}
            onPress={startTyping}
            hitSlop={8}
          >
            <ThemedText style={[styles.weightLabel, styles.weightTappable]}>
              {formatWeight(shownWeight)}
            </ThemedText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: Spacing.one,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  setLabel: {
    fontWeight: "600",
  },
  reps: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLabel: {
    fontSize: 18,
    fontWeight: "600",
  },
  repsLabel: {
    minWidth: 64,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  weightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  slider: {
    flex: 1,
    height: 40,
  },
  weightLabel: {
    minWidth: 48,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  weightTappable: {
    textDecorationLine: "underline",
  },
  typedWeight: {
    minWidth: 64,
    textAlign: "right",
  },
  weightInput: {
    fontSize: 16,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
  },
});
