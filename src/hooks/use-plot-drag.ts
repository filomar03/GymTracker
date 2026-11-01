import { useEffect, useMemo, useRef } from "react";
import { usePanGesture, type PanGestureConfig } from "react-native-gesture-handler";

/**
 * Horizontal drags on the plot area: they activate before the tab pager does
 * (at 15 px), so they never switch tabs, and vertical drags fail them and
 * scroll the list. Callbacks run on JS to update the selection.
 */
const DRAG = {
  activeOffsetX: [-10, 10] as [number, number],
  failOffsetY: [-10, 10] as [number, number],
  runOnJS: true,
};

export interface PlotDragOptions {
  /** Index of the session whose tooltips are open, or null. */
  selected: number | null;
  /** The session horizontally nearest to `px`, in plot-area coordinates. */
  nearest: (px: number) => number;
  /** Called with the session under the finger. */
  onSelectedChange?: (point: number | null) => void;
}

/**
 * The plot area's drag gesture: it selects the session nearest to where the
 * finger came down, opening its tooltips whatever was selected, then moves the
 * selection with the finger.
 */
export function usePlotDrag({ selected, nearest, onSelectedChange }: PlotDragOptions) {
  // Read by the drag callbacks, which are built once so the re-renders a drag
  // causes never rebuild the active gesture.
  const latest = useRef({ selected, nearest, onSelectedChange });
  useEffect(() => {
    latest.current = { selected, nearest, onSelectedChange };
  });
  // The session under the dragging finger.
  const dragAt = useRef(-1);
  // Where the finger came down: by activation it has moved past `DRAG.activeOffsetX`,
  // and on Android the translation restarts there, so the event no longer tells.
  const dragStartX = useRef(0);
  return usePanGesture(
    useMemo<PanGestureConfig>(
      () => ({
        ...DRAG,
        onBegin: (e) => {
          dragStartX.current = e.x;
        },
        onActivate: () => {
          const start = latest.current.nearest(dragStartX.current);
          dragAt.current = start;
          if (start !== latest.current.selected) latest.current.onSelectedChange?.(start);
        },
        onUpdate: (e) => {
          const next = latest.current.nearest(e.x);
          if (next === dragAt.current) return;
          dragAt.current = next;
          latest.current.onSelectedChange?.(next);
        },
      }),
      [],
    ),
  );
}
