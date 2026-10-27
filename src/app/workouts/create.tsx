import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { useSharedValue } from "react-native-reanimated";

import { ExerciseRow, type DraftExercise } from "@/components/exercise-row";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";

import { useTheme } from "@/hooks/use-theme";
import { createPlan } from "@/services/workout";
import type { PlanInput } from "@/services/types";

/** The vertical gap between adjacent rows in the list. */
const LIST_GAP = Spacing.two;

/**
 * How long the dragged card must sit in a new slot before the list reorders
 * around it (the other rows slide to fill the hole it left and open a hole
 * where the card is resting).
 */
const DWELL_MS = 400;

function blankExercise(): DraftExercise {
  return { name: "", tips: "", sets: "", reps: "", rest: "" };
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** The top of every row slot (relative to the list) for the given heights. */
function slotTops(heights: number[]): number[] {
  const tops: number[] = [];
  let acc = 0;
  for (let i = 0; i < heights.length; i++) {
    tops.push(acc);
    acc += heights[i] + LIST_GAP;
  }
  return tops;
}

/** Total list height (last slot top + last row height). */
function listHeight(heights: number[]): number {
  if (heights.length === 0) return 0;
  const tops = slotTops(heights);
  return tops[heights.length - 1] + heights[heights.length - 1];
}

/**
 * The offset (relative to its own laid-out top) that a card laid out at
 * slot `from` must move to so its center aligns with slot `to` in the layout
 * where the dragged card is removed and the others close the gap. This is
 * the "hole" the card settles into.
 */
function settleOffsetFor(heights: number[], from: number, to: number): number {
  if (from === to) return 0;
  const tops = slotTops(heights);
  const without = heights.filter((_, i) => i !== from);
  const topsWithout = slotTops(without);
  const targetTop = to > from ? topsWithout[to - 1] : topsWithout[to];
  return targetTop - tops[from];
}

/**
 * How far row `i` (not the dragged one) must slide so the list visually
 * matches "dragged row moved from `from` to `to`". Rows keep their heights.
 * Computed by removing the dragged row, inserting it at `to`, and comparing
 * each row's top before and after.
 */
function rowOffsetFor(heights: number[], from: number, to: number, i: number): number {
  if (i === from) return 0;
  const topBefore = slotTops(heights)[i];
  const without = heights.filter((_, k) => k !== from);
  const newIndex = i > from ? i - 1 : i; // row i's index after the dragged row is removed
  const withTarget = without.slice();
  withTarget.splice(to > from ? to - 1 : to, 0, heights[from]);
  const topAfter = slotTops(withTarget)[newIndex];
  return topAfter - topBefore;
}

/**
 * Plan creation screen: a title field (placeholder only), an editable
 * exercise list (add, remove, drag to reorder), and a Save that persists a
 * new chain root via createPlan. Form fields are strings; the service owns
 * validation, and the only screen-side rule is that a plan needs at least
 * one exercise.
 *
 * Reorder model:
 * - Each row reports its measured height, so slot positions are exact for
 *   variable-height cards.
 * - While a drag is live, the dragged card follows the finger (clamped to
 *   the list's top and bottom edges) on the UI thread; its laid-out slot
 *   stays put and reads as the hole.
 * - The card's slot is derived from its clamped position and stored in
 *   `dragSlot`. While the card is moving, the other rows do NOT move. Once
 *   the card has sat in a different slot for DWELL_MS, the other rows slide
 *   (animated) to fill the hole the card left and open a hole where the card
 *   is resting — the card keeps tracking the finger the whole time.
 * - On release the card springs into its hole (the settle offset published in
 *   `dragSettleOffset`), and only then is the `exercises` array reordered, in
 *   the same frame every slide offset snaps to 0, so nothing ever jumps.
 */
export default function CreateScreen() {
  const theme = useTheme();
  const [title, setTitle] = useState("");
  const [exercises, setExercises] = useState<DraftExercise[]>([blankExercise()]);
  const [heights, setHeights] = useState<number[]>([]);

  // One concurrent drag. Refs hold the values the gesture callbacks read
  // (they run outside the render's closure); state mirrors them so the
  // render can compute the other rows' slide offsets.
  //
  // Two slots, kept separate:
  // - pendingSlot: where the card's center is nearest right now. Drives
  //   `dragSettleOffset` so that, if released now, the card settles into the
  //   hole for that slot. Updated every frame the card crosses into a new
  //   slot.
  // - committedSlot: the slot the other rows have slid to make room. Only
  //   updated after the card has sat in a new slot for DWELL_MS, which is
  //   what moves the non-dragged rows.
  const dragIndexRef = useRef<number | null>(null);
  const pendingSlotRef = useRef<number | null>(null);
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [committedSlot, setCommittedSlot] = useState<number | null>(null);
  // Bumped on every committed reorder; rows snap their offsets to 0 when it
  // changes, because the layout itself moves to the final position in the
  // same frame.
  const [reorderToken, setReorderToken] = useState(0);
  // The offset the dragged card must settle into (relative to its laid-out
  // slot). Set whenever the card's slot changes; read on the UI thread by
  // the dragged row's onDeactivate worklet when it springs into the hole.
  const dragSettleOffset = useSharedValue(0);

  const clearDwellTimer = useCallback(() => {
    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearDwellTimer, [clearDwellTimer]);

  const reportHeight = useCallback((index: number, height: number) => {
    setHeights((hs) => {
      if (hs[index] === height) return hs;
      const next = hs.slice();
      next[index] = height;
      return next;
    });
  }, []);

  const patchExercise = useCallback(
    (index: number, patch: Partial<DraftExercise>) => {
      setExercises((prev) =>
        prev.map((ex, i) => (i === index ? { ...ex, ...patch } : ex)),
      );
    },
    [],
  );

  // Adding/removing is frozen while a drag is in flight: the drag's slot
  // math assumes a stable list.
  const addExercise = useCallback(() => {
    if (dragIndexRef.current !== null) return;
    setHeights([]);
    setExercises((prev) => [...prev, blankExercise()]);
  }, []);

  const deleteExercise = useCallback((index: number) => {
    if (dragIndexRef.current !== null) return;
    setHeights([]);
    setExercises((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSave = useCallback(() => {
    if (exercises.length === 0) {
      Alert.alert("Add at least one exercise");
      return;
    }
    const input: PlanInput = {
      title,
      exercises: exercises.map((ex) => ({
        name: ex.name.trim(),
        tips: ex.tips.trim() || undefined,
        sets: Number(ex.sets),
        reps: Number(ex.reps),
        restSecs: Number(ex.rest),
      })),
    };
    try {
      createPlan(input);
      router.back();
    } catch (err) {
      Alert.alert("Could not save plan", errorMessage(err));
    }
  }, [title, exercises]);

  const handleDragStart = useCallback((index: number) => {
    clearDwellTimer();
    dragIndexRef.current = index;
    pendingSlotRef.current = index;
    // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
    dragSettleOffset.value = 0;
    setDragIndex(index);
    setCommittedSlot(null);
  }, [clearDwellTimer, dragSettleOffset]);

  /**
   * Called every frame with the card's raw vertical travel. The slot the
   * card's center is nearest to is derived (after clamping to the list
   * bounds); if it changed, (re)start the dwell timer and publish it via
   * `dragSlot` so the other rows can slide once the dwell elapses.
   */
  const handleDragMove = useCallback(
    (travelY: number) => {
      const from = dragIndexRef.current;
      if (from === null) return;
      const hs = heights.slice(0, exercises.length);
      if (hs.length === 0) return;

      // Clamp so the card cannot leave the list's top or bottom edge.
      const tops = slotTops(hs);
      const ownTop = tops[from];
      const minTravel = -ownTop;
      const maxTravel = listHeight(hs) - (ownTop + hs[from]);
      const clamped = Math.max(minTravel, Math.min(maxTravel, travelY));

      // The slot the card's center is nearest to in the laid-out order.
      const cardCenter = ownTop + clamped + hs[from] / 2;
      let slot = from;
      let best = Number.POSITIVE_INFINITY;
      for (let j = 0; j < hs.length; j++) {
        const d = Math.abs(cardCenter - (tops[j] + hs[j] / 2));
        if (d < best) {
          best = d;
          slot = j;
        }
      }
      if (slot === pendingSlotRef.current) return;
      pendingSlotRef.current = slot;
      // Where the card must settle if released now: from its laid-out slot to
      // the slot it currently rests in. Updated live so a release settles
      // into the right hole even before the dwell commits.
      // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
      dragSettleOffset.value = settleOffsetFor(hs, from, slot);

      // (Re)start the dwell: only after the card has sat in this slot for
      // DWELL_MS do the other rows slide to make room.
      clearDwellTimer();
      dwellTimerRef.current = setTimeout(() => {
        dwellTimerRef.current = null;
        const s = pendingSlotRef.current;
        if (s !== null && s !== from) {
          setCommittedSlot(s);
        }
      }, DWELL_MS);
    },
    [clearDwellTimer, heights, exercises, dragSettleOffset],
  );

  /**
   * Called on release. The screen reads its own `dragSlotRef` for the slot
   * the card is resting in. The card settles (animated) into that slot via
   * `dragSettleOffset`; the array is reordered in the same frame every offset
   * snaps to 0.
   */
  const handleDragEnd = useCallback(() => {
    clearDwellTimer();
    const from = dragIndexRef.current;
    const slot = pendingSlotRef.current ?? from;
    dragIndexRef.current = null;
    pendingSlotRef.current = null;
    setDragIndex(null);
    setCommittedSlot(null);
    if (from === null || slot === null) return;
    const fromIndex = from;
    const toIndex = slot;
    setReorderToken((t) => t + 1);
    if (toIndex !== fromIndex) {
        setExercises((prev) => {
          const next = prev.slice();
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return next;
        });
        setHeights([]); // heights are keyed by index; rebuild after reorder
      }
  }, [clearDwellTimer]);

  /**
   * The slide target for each row relative to its laid-out slot:
   * - the dragged row gets 0 here; it follows the finger via its own
   *   `dragOffset` shared value (set on the UI thread in `onUpdate`).
   * - every other row gets the offset that places it in the arrangement
   *   where the dragged card is at `committedSlot` (only after the dwell).
   */
  const targetOffsetFor = (i: number): number => {
    if (dragIndex === null || committedSlot === null || i === dragIndex) return 0;
    const hs = heights.slice(0, exercises.length);
    if (hs.length === 0) return 0;
    return rowOffsetFor(hs, dragIndex, committedSlot, i);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Plan name"
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { color: theme.text }]}
      />

      <View style={styles.list}>
        {exercises.map((ex, index) => (
          <ExerciseRow
            key={index}
            value={ex}
            onChange={(patch) => patchExercise(index, patch)}
            onDelete={() => deleteExercise(index)}
            index={index}
            targetOffset={targetOffsetFor(index)}
            reorderToken={reorderToken}
            isDragged={index === dragIndex}
            dragInFlight={dragIndex !== null}
            onMeasured={reportHeight}
            dragSettleOffset={dragSettleOffset}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
          />
        ))}
      </View>

      <Pressable
        accessibilityLabel="Add exercise"
        onPress={addExercise}
        style={({ pressed }) => [
          styles.addButton,
          { borderColor: theme.textSecondary },
          pressed && { opacity: 0.6 },
        ]}
      >
        <ThemedText themeColor="textSecondary" style={styles.buttonLabel}>
          Add exercise
        </ThemedText>
      </Pressable>

      <Pressable
        accessibilityLabel="Save plan"
        onPress={handleSave}
        style={({ pressed }) => [styles.saveButton, pressed && { opacity: 0.8 }]}
      >
        <ThemedText style={styles.saveLabel}>Save plan</ThemedText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  input: {
    fontSize: 16,
  },
  list: {
    gap: Spacing.two,
  },
  addButton: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    alignItems: "center",
  },
  buttonLabel: {
    fontWeight: "600",
  },
  saveButton: {
    borderRadius: 12,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: "#3c87f7",
    alignItems: "center",
  },
  saveLabel: {
    color: "#fff",
    fontWeight: "600",
  },
});
