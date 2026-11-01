import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSharedValue } from "react-native-reanimated";

import { moveItem } from "@/utils/array";
import { listHeight, measuredHeights, nearestSlot, reorderOffsets, slotTops } from "@/utils/reorder";

/**
 * How long the dragged card must sit in a new slot before the list reorders
 * around it (the other rows slide to fill the hole it left and open a hole
 * where the card is resting).
 */
const DWELL_MS = 400;

/**
 * The drag-to-reorder state machine of a list of `count` rows. It owns the
 * measured heights, the drag slots, the dwell timer and the settle offset; the
 * caller owns the rows and moves them when `onReorder` fires.
 *
 * `onReorder` must be stable: it reaches the rows' memoized gesture config
 * through `onDragEnd`, and a rebuild rebinds the gesture mid-drag.
 *
 * Reorder model:
 * - Each row reports its measured height, so slot positions are exact for
 *   variable-height cards.
 * - While a drag is live, the dragged card follows the finger (clamped to
 *   the list's top and bottom edges) on the UI thread; its laid-out slot
 *   stays put and reads as the hole.
 * - The card's slot is derived from its clamped position and stored in
 *   `pendingSlotRef`. While the card is moving, the other rows do NOT move.
 *   Once the card has sat in a different slot for DWELL_MS, the other rows
 *   slide (animated) to fill the hole the card left and open a hole where the
 *   card is resting — the card keeps tracking the finger the whole time.
 * - On release the card springs into its hole (the settle offset published in
 *   `dragSettleOffset`), and only then is the list reordered, in the same frame
 *   every slide offset snaps to 0, so nothing ever jumps.
 */
export function useReorderDrag(count: number, onReorder: (from: number, to: number) => void) {
  // Measured row heights, keyed by row index. Kept in step with every
  // add / delete / reorder (rather than cleared and re-measured): onLayout
  // only fires for rows whose layout changed, so a cleared array would stay
  // partly empty.
  const [heights, setHeights] = useState<number[]>([]);
  const rowHeights = useMemo(() => measuredHeights(heights, count), [heights, count]);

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

  /** Whether a drag is in flight; the list must not change meanwhile. */
  const isDragging = useCallback(() => dragIndexRef.current !== null, []);

  /** Drops row `index`'s height: call it when that row is removed. */
  const forgetRow = useCallback((index: number) => {
    setHeights((hs) => hs.filter((_, i) => i !== index));
  }, []);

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

      const slot = nearestSlot(hs, from, travelY);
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
   * Called once the released card has settled (animated, via
   * `dragSettleOffset`) into the slot in `pendingSlotRef`; the list is
   * reordered in the same frame every offset snaps to 0.
   */
  const handleDragEnd = useCallback(() => {
    clearDwellTimer();
    const from = dragIndexRef.current;
    const to = pendingSlotRef.current ?? from;
    dragIndexRef.current = null;
    pendingSlotRef.current = null;
    setDragIndex(null);
    setCommittedSlot(null);
    if (from === null || to === null) return;
    setReorderToken((t) => t + 1);
    if (to !== from) {
      onReorder(from, to);
      // Heights are keyed by index: move them with their rows.
      setHeights((hs) => moveItem(hs, from, to));
    }
  }, [clearDwellTimer, onReorder]);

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

  /** The drag props of row `i`. */
  const rowProps = (i: number) => {
    const bounds = dragBoundsFor(i);
    return {
      targetOffset: targetOffsetFor(i),
      minTravel: bounds.min,
      maxTravel: bounds.max,
      reorderToken,
      isDragged: i === dragIndex,
      dragInFlight: dragIndex !== null,
      onMeasured: reportHeight,
      dragSettleOffset,
      onDragStart: handleDragStart,
      onDragMove: handleDragMove,
      onDragEnd: handleDragEnd,
    };
  };

  return { isDragging, forgetRow, rowProps };
}
