import { exerciseDone, type Timers } from "@/utils/tracking-timers";

/**
 * The exercise to bring into view once timer `j` of exercise `e` is consumed
 * (R-TRK-16): `e` itself, unless that was its last set; then the next exercise
 * in plan order with an unconsumed timer, or `e` when no later one has any.
 * Earlier exercises are never chosen.
 */
export function focusTarget(timers: Timers, e: number, j: number): number {
  if (j < timers[e].length - 1) return e;
  for (let k = e + 1; k < timers.length; k++) if (!exerciseDone(timers[k])) return k;
  return e;
}

/** The first exercise in plan order with an unconsumed timer, or null when all are done (R-TRK-16). */
export function firstUnfinished(timers: Timers): number | null {
  const k = timers.findIndex((row) => !exerciseDone(row));
  return k === -1 ? null : k;
}

/** A card's place in the scroll content. */
export interface CardLayout {
  y: number;
  height: number;
}

/** The scrolling area: its current offset and its height. */
export interface ScrollViewport {
  offset: number;
  height: number;
}

/**
 * The scroll offset that brings `card` into view, or null when it is already
 * fully visible (R-TRK-16): centred in the viewport, or aligned to its top when
 * taller than it, clamped to the content's bounds.
 */
export function scrollOffsetFor(card: CardLayout, view: ScrollViewport, contentHeight: number): number | null {
  const visible = card.y >= view.offset && card.y + card.height <= view.offset + view.height;
  if (visible) return null;
  const target = card.height > view.height ? card.y : card.y + card.height / 2 - view.height / 2;
  const max = Math.max(0, contentHeight - view.height);
  return Math.min(max, Math.max(0, target));
}
