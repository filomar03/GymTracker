/**
 * Pure slot maths of the drag-to-reorder list: rows have variable measured
 * heights and a fixed gap between them.
 */
import { Spacing } from "@/constants/theme";
import { moveItem } from "@/utils/array";

/** The vertical gap between adjacent rows in the list. */
const LIST_GAP = Spacing.two;

/** The top of every row slot (relative to the list) for the given heights. */
export function slotTops(heights: number[]): number[] {
  const tops: number[] = [];
  let acc = 0;
  for (let i = 0; i < heights.length; i++) {
    tops.push(acc);
    acc += heights[i] + LIST_GAP;
  }
  return tops;
}

/** Total list height (every row plus the gaps between them). */
export function listHeight(heights: number[]): number {
  return heights.reduce((sum, h) => sum + h, 0) + Math.max(0, heights.length - 1) * LIST_GAP;
}

/**
 * The heights of the first `count` rows, or null while any of them has not
 * been measured yet (the slot math would otherwise produce NaN).
 */
export function measuredHeights(heights: number[], count: number): number[] | null {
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
export function reorderOffsets(heights: number[], from: number, to: number): number[] {
  const order = moveItem(heights.map((_, i) => i), from, to);
  const tops = slotTops(heights);
  const newTops = slotTops(order.map((i) => heights[i]));
  const offsets = new Array<number>(heights.length);
  order.forEach((orig, pos) => {
    offsets[orig] = newTops[pos] - tops[orig];
  });
  return offsets;
}

/**
 * The slot, in the laid-out order, that the center of row `from` is nearest to
 * after travelling `travelY` from its own slot.
 */
export function nearestSlot(heights: number[], from: number, travelY: number): number {
  const tops = slotTops(heights);
  const cardCenter = tops[from] + travelY + heights[from] / 2;
  let slot = from;
  let best = Number.POSITIVE_INFINITY;
  for (let j = 0; j < heights.length; j++) {
    const d = Math.abs(cardCenter - (tops[j] + heights[j] / 2));
    if (d < best) {
      best = d;
      slot = j;
    }
  }
  return slot;
}
