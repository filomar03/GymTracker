import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { useSharedValue } from "react-native-reanimated";

import { showDialog } from "@/components/dialog";
import { ExerciseRow, type DraftExercise } from "@/components/exercise-row";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";

import { useTheme } from "@/hooks/use-theme";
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

/** A copy of `items` with the item at `from` moved to index `to`. */
function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = items.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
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
 * The heights of the first `count` rows, or null while any of them has not
 * been measured yet (the slot math would otherwise produce NaN).
 */
function measuredHeights(heights: number[], count: number): number[] | null {
  const hs = Array.from({ length: count }, (_, i) => heights[i]);
  return hs.every((h) => typeof h === "number") ? hs : null;
}

/**
 * Per-row offsets (indexed by laid-out position) that make the list look
 * like row `from` was moved to index `to`, exactly as `moveItem` reorders the
 * array on release: each row's top in the reordered list minus its laid-out
 * top. Entry `from` is the dragged card's settle offset (the hole it springs
 * into); every other entry is that row's slide offset.
 */
function reorderOffsets(heights: number[], from: number, to: number): number[] {
  const order = moveItem(heights.map((_, i) => i), from, to);
  const tops = slotTops(heights);
  const newTops = slotTops(order.map((i) => heights[i]));
  const offsets = new Array<number>(heights.length);
  order.forEach((orig, pos) => {
    offsets[orig] = newTops[pos] - tops[orig];
  });
  return offsets;
}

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
 * a plan needs at least one exercise.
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
  // Measured row heights, keyed by row index. Kept in step with every
  // add / delete / reorder (rather than cleared and re-measured): onLayout
  // only fires for rows whose layout changed, so a cleared array would stay
  // partly empty.
  const [heights, setHeights] = useState<number[]>([]);
  const rowHeights = useMemo(
    () => measuredHeights(heights, exercises.length),
    [heights, exercises.length],
  );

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
    setExercises((prev) => [...prev, blankExercise()]);
  }, []);

  const deleteExercise = useCallback((index: number) => {
    if (dragIndexRef.current !== null) return;
    setHeights((hs) => hs.filter((_, i) => i !== index));
    setExercises((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSave = useCallback(() => {
    if (exercises.length === 0) {
      showDialog("Add at least one exercise");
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
      onSubmit(input);
    } catch (err) {
      showDialog("Could not save plan", errorMessage(err));
    }
  }, [title, exercises, onSubmit]);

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
   * Called every frame with the card's vertical travel (already clamped to
   * the list's edges by the row). The slot the card's center is nearest to
   * is derived; if it changed, publish where the card would settle and
   * (re)start the dwell timer that slides the other rows once it elapses.
   */
  const handleDragMove = useCallback(
    (travelY: number) => {
      const from = dragIndexRef.current;
      if (from === null || rowHeights === null) return;
      const hs = rowHeights;

      // The slot the card's center is nearest to in the laid-out order.
      const tops = slotTops(hs);
      const cardCenter = tops[from] + travelY + hs[from] / 2;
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
      dragSettleOffset.value = reorderOffsets(hs, from, slot)[from];

      // (Re)start the dwell: only after the card has sat in this slot for
      // DWELL_MS do the other rows slide to make room (or slide back, when
      // the card returns to its own slot).
      clearDwellTimer();
      dwellTimerRef.current = setTimeout(() => {
        dwellTimerRef.current = null;
        setCommittedSlot(pendingSlotRef.current);
      }, DWELL_MS);
    },
    [clearDwellTimer, rowHeights, dragSettleOffset],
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
      setExercises((prev) => moveItem(prev, fromIndex, toIndex));
      // Heights are keyed by index: move them with their rows.
      setHeights((hs) => moveItem(hs, fromIndex, toIndex));
    }
  }, [clearDwellTimer]);

  /**
   * The slide target for each row relative to its laid-out slot:
   * - the dragged row gets 0 here; it follows the finger via its own
   *   `dragOffset` shared value (set on the UI thread in `onUpdate`).
   * - every other row gets the offset that places it in the arrangement
   *   where the dragged card is at `committedSlot` (only after the dwell).
   */
  const slideOffsets =
    dragIndex !== null && committedSlot !== null && rowHeights !== null
      ? reorderOffsets(rowHeights, dragIndex, committedSlot)
      : null;
  const targetOffsetFor = (i: number): number =>
    i === dragIndex ? 0 : (slideOffsets?.[i] ?? 0);

  /**
   * How far row `i` may travel up (negative) and down before its card would
   * leave the list: it stops at the top of the first row and the bottom of
   * the last. Zero until every row has been measured.
   */
  const dragBoundsFor = (i: number): { min: number; max: number } => {
    if (rowHeights === null) return { min: 0, max: 0 };
    const top = slotTops(rowHeights)[i];
    return { min: -top, max: listHeight(rowHeights) - (top + rowHeights[i]) };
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
            minTravel={dragBoundsFor(index).min}
            maxTravel={dragBoundsFor(index).max}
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
        accessibilityLabel={saveLabel}
        onPress={handleSave}
        style={({ pressed }) => [styles.saveButton, pressed && { opacity: 0.8 }]}
      >
        <ThemedText style={styles.saveLabel}>{saveLabel}</ThemedText>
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
