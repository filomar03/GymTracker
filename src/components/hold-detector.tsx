import { useEffect, useMemo, useRef, type ReactElement } from "react";
import { GestureDetector, useLongPressGesture, type LongPressGestureConfig } from "react-native-gesture-handler";

import { holdPulse } from "@/utils/haptics";

/** How far (dp) the finger may move before a hold is abandoned. */
export const HOLD_MAX_DISTANCE = 10;

export interface HoldDetectorProps {
  /** The hold's action; with none the hold is off. */
  onHold?: () => void;
  /** How long (ms) the finger stays down before the hold acts. */
  holdMs: number;
  /** Off while false (the detector stays mounted). */
  enabled?: boolean;
  /** Extends the area a hold may start in, as the wrapped control's own `hitSlop`. */
  hitSlop?: number;
  /** The control: a `Pressable` that keeps taps and accessibility actions. */
  children: ReactElement;
}

/**
 * A hold that acts at the threshold: once the finger has stayed down, within
 * {@link HOLD_MAX_DISTANCE}, for `holdMs`, the firm pulse and `onHold` run
 * at once, while the finger is still down. A move, a scroll or a lift before
 * then abandons it.
 *
 * Recognised by gesture-handler around the wrapped `Pressable`: activating
 * cancels the `Pressable`'s JS touch while it is still mounted, so the lift
 * that follows is no tap, and the state change (which may unmount or replace
 * the pressed element) leaves no responder behind to swallow the next press.
 *
 * Turned off with `enabled`, never by unmounting, so a control whose hold
 * comes and goes keeps its element (and its animations).
 */
export function HoldDetector({ onHold, holdMs, enabled = true, hitSlop, children }: HoldDetectorProps) {
  const on = enabled && onHold !== undefined;
  // The latest action and switch, read when the hold activates.
  const latest = useRef({ onHold, on });
  useEffect(() => {
    latest.current = { onHold, on };
  });
  const gesture = useLongPressGesture(
    useMemo<LongPressGestureConfig>(
      () => ({
        minDuration: holdMs,
        maxDistance: HOLD_MAX_DISTANCE,
        hitSlop,
        enabled: on,
        runOnJS: true,
        onActivate: () => {
          if (!latest.current.on) return;
          holdPulse();
          latest.current.onHold?.();
        },
      }),
      [holdMs, hitSlop, on],
    ),
  );
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}
