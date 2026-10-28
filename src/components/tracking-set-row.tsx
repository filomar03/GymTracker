import Slider from "@react-native-community/slider";
import { memo, useCallback, useEffect, useRef, useState } from "react";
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

  // The slider gets a stable release handler, so a new `onWeightChange`
  // identity (one per parent render) never reaches the native slider.
  const onWeightChangeRef = useRef(onWeightChange);
  useEffect(() => {
    onWeightChangeRef.current = onWeightChange;
  }, [onWeightChange]);
  const handleRelease = useCallback((value: number) => {
    setSliding(null);
    onWeightChangeRef.current(value);
  }, []);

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
        <WeightSlider
          min={range.min}
          max={range.max}
          value={weight}
          trackColor={theme.textSecondary}
          onSliding={setSliding}
          onRelease={handleRelease}
        />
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

interface WeightSliderProps {
  min: number;
  max: number;
  value: number;
  trackColor: string;
  /** Live value while the thumb is dragged (must be stable). */
  onSliding: (value: number) => void;
  /** Thumb released (must be stable). */
  onRelease: (value: number) => void;
}

/**
 * The native slider, isolated so it re-renders only when its range, value or
 * colour change: not on live-label updates, timer ticks or parent renders.
 * `value` is clamped into the range and never non-finite, so the native side
 * only ever receives a position it can show.
 */
const WeightSlider = memo(function WeightSlider({
  min,
  max,
  value,
  trackColor,
  onSliding,
  onRelease,
}: WeightSliderProps) {
  const position = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  return (
    <Slider
      style={styles.slider}
      minimumValue={min}
      maximumValue={max}
      step={WEIGHT_STEP}
      value={position}
      onValueChange={onSliding}
      onSlidingComplete={onRelease}
      minimumTrackTintColor="#3c87f7"
      maximumTrackTintColor={trackColor}
      thumbTintColor="#3c87f7"
    />
  );
});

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
