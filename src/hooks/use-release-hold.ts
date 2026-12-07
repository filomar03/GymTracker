import { useRef } from "react";

import { holdPulse } from "@/utils/haptics";

/**
 * `Pressable` props for a hold that acts when the finger lifts. The long
 * press arms it and gives the firm pulse at once, so the user knows they can
 * let go; the press-out that follows (a lift, or a cancel once the pulse has
 * announced it) runs `onHold`. A press-out without a long press is a tap and
 * does nothing here.
 *
 * Acting on release means the state change, which unmounts or replaces the
 * pressed element, happens once no touch is active: run under the finger, it
 * left the native responder on a view that no longer existed, and the next
 * press anywhere on the screen was lost.
 *
 * With no `onHold` there is no hold: no props are returned.
 */
export function useReleaseHold(onHold: (() => void) | undefined): { onLongPress?: () => void; onPressOut?: () => void } {
  const armed = useRef(false);
  if (!onHold) return {};
  return {
    onLongPress: () => {
      armed.current = true;
      holdPulse();
    },
    onPressOut: () => {
      if (!armed.current) return;
      armed.current = false;
      onHold();
    },
  };
}
