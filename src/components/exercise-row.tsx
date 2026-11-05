import { useLayoutEffect, useMemo, useRef } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { SymbolView } from "expo-symbols";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  type SharedValue,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { DraftExercise } from "@/utils/plan-draft";

/** Vertical finger travel, in points, before the drag gesture activates. */
const DRAG_ACTIVATION_OFFSET = 10;

export interface ExerciseRowProps {
  /** The row's current draft values. */
  value: DraftExercise;
  /** Apply a partial patch to this row's draft. */
  onChange: (patch: Partial<DraftExercise>) => void;
  /** The name field's editing ended (blur / submit): the name is committed. */
  onNameCommit?: () => void;
  /** Remove this row from the list. */
  onDelete: () => void;
  /** This row's position in the list. */
  index: number;
  /**
   * Animated translateY target, in points, relative to the row's laid-out
   * slot. The screen gives this to every non-dragged row; the dragged row
   * ignores it (it follows the finger instead).
   */
  targetOffset: number;
  /**
   * Bounds for the dragged card's translateY, in points, relative to its
   * laid-out slot, so the card cannot leave the list (above the first row
   * or below the last).
   */
  minTravel: number;
  maxTravel: number;
  /**
   * Increments every time the screen commits a reorder. When it changes,
   * the row snaps (without animating) to offset 0, because the layout
   * itself has moved to the final position in the same frame.
   */
  reorderToken: number;
  /** True while this row is the one being dragged. */
  isDragged: boolean;
  /** True while any row is being dragged; disables the other rows' gestures. */
  dragInFlight: boolean;
  /** Reports this row's measured height to the screen for the slot math. */
  onMeasured: (index: number, height: number) => void;
  /**
   * Screen-owned offset the dragged card settles into when released
   * (relative to its laid-out slot). Read on the UI thread in `onDeactivate`.
   */
  dragSettleOffset: SharedValue<number>;
  /** Called when this row's drag gesture activates. */
  onDragStart?: (index: number) => void;
  /** Called every frame with the card's clamped vertical travel, in points. */
  onDragMove?: (translationY: number) => void;
  /** Called when the drag is released. */
  onDragEnd?: () => void;
}

/**
 * Editable exercise row for the create and edit screens: a drag handle, a
 * single-line name field, numeric sets / reps / rest / slider step fields, a
 * multiline tips field at the bottom, and a delete icon.
 *
 * Drag behaviour (the row's part of it):
 * - The row is always mounted in the list and always carries its drag
 *   gesture on the handle, so the text inputs stay touchable.
 * - While dragged, the card follows the finger via an animated translateY
 *   (`dragOffset`, set on the UI thread) and paints above its neighbours
 *   (zIndex); its laid-out slot stays put and reads as the hole.
 * - The screen decides when the other rows slide and when the card settles;
 *   the row only animates toward the `targetOffset` it is handed, and snaps
 *   to 0 when the reorder token changes, so nothing ever jumps.
 */
export function ExerciseRow({
  value,
  onChange,
  onNameCommit,
  onDelete,
  index,
  targetOffset,
  minTravel,
  maxTravel,
  reorderToken,
  isDragged,
  dragInFlight,
  onMeasured,
  dragSettleOffset,
  onDragStart,
  onDragMove,
  onDragEnd,
}: ExerciseRowProps) {
  const theme = useTheme();

  // Animated translateY relative to this row's laid-out slot. For a
  // non-dragged row this tracks the screen's `targetOffset`; for the
  // dragged row it tracks the finger (`dragOffset`) and settles into the
  // hole on release.
  const offset = useSharedValue(0);
  const lastToken = useRef(reorderToken);
  // useLayoutEffect (not useEffect): the snap below must land in the same
  // commit as the DOM reorder, or rows would sit at the wrong position for
  // a frame.
  useLayoutEffect(() => {
    if (lastToken.current !== reorderToken) {
      // The DOM was reordered: the layout already sits at the final
      // position, so zero the transform without animating.
      lastToken.current = reorderToken;
      offset.value = 0;
    } else {
      offset.value = withSpring(targetOffset, { duration: 250, dampingRatio: 1 });
    }
  }, [targetOffset, reorderToken, offset]);

  // Live finger travel while this row is dragged; owned here because the
  // gesture runs here.
  const dragOffset = useSharedValue(0);

  // One vertical drag gesture per row, attached to the drag handle. A row
  // can start a drag only while no drag is in flight; the dragged row keeps
  // its gesture enabled for the whole gesture. The config is memoized so it
  // is not rebuilt while a drag is in flight (a rebuild rebinds the
  // gesture's native config mid-gesture).
  //
  // The gesture hooks run their callbacks on the UI thread, so Reanimated
  // requires each callback to be a worklet (the "worklet" directive; the
  // Babel plugin compiles it). React state updates are scheduled back to
  // the JS thread with runOnJS.
  const gesture = usePanGesture(
    useMemo(
      () => ({
        enabled: isDragged || !dragInFlight,
        activeOffsetY: [-DRAG_ACTIVATION_OFFSET, DRAG_ACTIVATION_OFFSET],
        onActivate: () => {
          "worklet";
          // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
          dragOffset.value = 0;
          if (onDragStart) runOnJS(onDragStart)(index);
        },
        onUpdate: (event) => {
          "worklet";
          // The card follows the finger, clamped to the list's edges; the
          // screen derives the slot from this same clamped travel.
          const travel = Math.min(maxTravel, Math.max(minTravel, event.translationY));
          // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
          dragOffset.value = travel;
          if (onDragMove) runOnJS(onDragMove)(travel);
        },
        onDeactivate: () => {
          "worklet";
          // Spring the card from the finger position into the hole the
          // screen published in `dragSettleOffset`. Keep isDragged true during
          // the spring so the card animates via dragOffset, not offset. Only
          // after it arrives do we hand back to the screen (onDragEnd), which
          // clears the drag state and reorders the list in the same frame
          // every offset snaps to 0.
          const settle = dragSettleOffset.value;
          // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
          dragOffset.value = withSpring(
            settle,
            { duration: 250, dampingRatio: 1 },
            (finished) => {
              "worklet";
              if (!finished) return;
              if (onDragEnd) runOnJS(onDragEnd)();
            },
          );
        },
      }),
      [
        isDragged,
        dragInFlight,
        index,
        minTravel,
        maxTravel,
        onDragStart,
        onDragMove,
        onDragEnd,
        dragOffset,
        dragSettleOffset,
      ],
    ),
  );

  const cardAnim = useAnimatedStyle(() => ({
    // While dragged the card moves with dragOffset; its laid-out slot stays
    // in place and reads as the hole left behind in the list.
    transform: [{ translateY: isDragged ? dragOffset.value : offset.value }],
  }));

  return (
    <Animated.View
      onLayout={(event) => onMeasured(index, event.nativeEvent.layout.height)}
      style={[cardAnim, isDragged && styles.draggedOnTop]}
    >
      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.topRow}>
          <GestureDetector gesture={gesture}>
            <View style={styles.handle} accessibilityLabel="Drag to reorder">
              <SymbolView
                name={{ ios: "chevron.up.chevron.down", android: "drag_indicator" }}
                size={16}
                tintColor={theme.textSecondary}
              />
            </View>
          </GestureDetector>
          <TextInput
            value={value.name}
            onChangeText={(name) => onChange({ name })}
            onEndEditing={onNameCommit}
            placeholder="Exercise"
            placeholderTextColor={theme.textSecondary}
            style={[styles.input, { color: theme.text }]}
          />
          <Pressable
            accessibilityLabel="Delete exercise"
            hitSlop={8}
            onPress={onDelete}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : undefined })}
          >
            <SymbolView
              name={{ ios: "trash", android: "delete" }}
              size={18}
              tintColor={theme.textSecondary}
            />
          </Pressable>
        </View>
        <View style={styles.numbersRow}>
          <NumberField
            label="Sets"
            value={value.sets}
            onTextChange={(sets) => onChange({ sets })}
          />
          <NumberField
            label="Reps"
            value={value.reps}
            onTextChange={(reps) => onChange({ reps })}
          />
          <NumberField
            label="Rest"
            value={value.rest}
            onTextChange={(rest) => onChange({ rest })}
          />
          <NumberField
            label="Slider step"
            value={value.sliderStep}
            onTextChange={(sliderStep) => onChange({ sliderStep, sliderStepEdited: true })}
            keyboardType="decimal-pad"
            accessibilityLabel="Slider step"
          />
        </View>
        {/* Tips sits at the bottom and is multiline: it grows with its
            content, and because the card has no fixed height the whole card
            grows with it (the drag math reads the measured height). */}
        <TextInput
          value={value.tips}
          onChangeText={(tips) => onChange({ tips })}
          placeholder="Tips (optional)"
          placeholderTextColor={theme.textSecondary}
          multiline
          style={[styles.tipsInput, { color: theme.text }]}
        />
      </ThemedView>
    </Animated.View>
  );
}

/** A labeled single-line numeric field (label above the input). */
function NumberField({
  label,
  value,
  onTextChange,
  keyboardType = "numeric",
  accessibilityLabel,
}: {
  label: string;
  value: string;
  onTextChange: (text: string) => void;
  keyboardType?: "numeric" | "decimal-pad";
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <ThemedText themeColor="textSecondary" style={styles.fieldLabel}>
        {label}
      </ThemedText>
      <TextInput
        value={value}
        onChangeText={onTextChange}
        keyboardType={keyboardType}
        accessibilityLabel={accessibilityLabel}
        style={[styles.numberInput, { color: theme.text }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    // No fixed height: the card sizes to its content. The drag math uses
    // the measured heights reported through onMeasured, not a constant.
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  // The dragged row paints above the rows it crosses; without this, later
  // list rows paint over the card while it travels down the list.
  draggedOnTop: {
    zIndex: 999,
  },
  // The gesture's touch target: a small padded box around the drag glyph.
  // The detector makes its children untouchable, so the glyph is visual
  // only and this box is what receives the drag.
  handle: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  // No fixed height on the inputs: a native text field has its own
  // intrinsic height (font line height + platform padding); a fixed height
  // smaller than that truncates the text and adds a vertical scrollbar.
  input: {
    flex: 1,
    fontSize: 16,
  },
  numbersRow: {
    flexDirection: "row",
    gap: Spacing.two,
  },
  field: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 12,
  },
  numberInput: {
    flex: 1,
    fontSize: 14,
  },
  // Multiline tips: no fixed height, so it grows with its content and the
  // card grows with it. textAlignVertical keeps Android text at the top as
  // it wraps across lines.
  tipsInput: {
    fontSize: 14,
    textAlignVertical: "top",
  },
});
