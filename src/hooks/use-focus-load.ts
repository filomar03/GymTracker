import { useFocusEffect } from "expo-router";
import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Loads a screen's data before its first frame, and again on every return.
 *
 * `load` runs in a layout effect on mount (and again whenever `load` changes):
 * state it sets is rendered before the frame is shown, so a pushed screen
 * slides in already filled instead of blank. The focus effect skips the run
 * that follows (opening reads once, not twice) and reloads on every later
 * focus. `onBlur` runs when the screen loses focus or unmounts.
 *
 * `load` must report its own errors (as `attempt` does): it runs inside a
 * React effect.
 */
export function useFocusLoad(load: () => void, onBlur?: () => void): void {
  // Set when the layout effect has just loaded, so the next focus run skips.
  const loadedRef = useRef(false);

  useLayoutEffect(() => {
    load();
    loadedRef.current = true;
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (loadedRef.current) loadedRef.current = false;
      else load();
      return onBlur;
    }, [load, onBlur]),
  );
}
