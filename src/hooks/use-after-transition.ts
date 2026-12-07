import { useNavigation, type NativeStackNavigationProp } from "expo-router";
import { useEffect, useState } from "react";

/**
 * How long to wait for a transition that never reports its end: a link or an
 * initial route has no slide. Above the ~200 ms push (`stackScreenOptions`),
 * below the 400 ms the test helper `settle()` advances.
 */
export const AFTER_TRANSITION_FALLBACK_MS = 350;

/**
 * False while the screen is still sliding in, then true for good: once the
 * navigator reports the end of the opening transition (`transitionEnd`, not
 * closing), or after `AFTER_TRANSITION_FALLBACK_MS`, whichever comes first.
 * Lets a screen keep costly work out of the push animation.
 */
export function useAfterTransition(): boolean {
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();
  const [arrived, setArrived] = useState(false);

  useEffect(() => {
    if (arrived) return;
    const timer = setTimeout(() => setArrived(true), AFTER_TRANSITION_FALLBACK_MS);
    const unsubscribe = navigation.addListener("transitionEnd", (event) => {
      if (!event.data.closing) setArrived(true);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [arrived, navigation]);

  return arrived;
}
