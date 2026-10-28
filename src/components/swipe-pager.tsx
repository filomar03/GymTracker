import { Children, useEffect, useMemo, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export interface SwipePagerProps {
  /** Index of the selected page; owned by the screen (e.g. a top tab bar). */
  index: number;
  /** Called when a swipe settles on a different page. */
  onIndexChange: (index: number) => void;
  /** One child per page, laid out left to right. */
  children: ReactNode;
}

/** Horizontal travel before the swipe claims the touch. */
const ACTIVATION_OFFSET = 15;
/** Vertical travel that hands the touch to the pages' own scroll views. */
const FAIL_OFFSET = 10;
/** A fling faster than this (px/s) changes page regardless of distance. */
const FLING_VELOCITY = 500;
const TRANSITION_MS = 250;

/**
 * Full-width horizontal pager: pages slide when `index` changes and can be
 * swiped left/right. All pages stay mounted, so their state (e.g. an edit
 * draft) survives switching. Vertical drags fall through to the pages.
 */
export function SwipePager({ index, onIndexChange, children }: SwipePagerProps) {
  const pages = Children.toArray(children);
  const count = pages.length;
  const { width } = useWindowDimensions();
  // Page position in page units: 0 = first page, fractional mid-swipe.
  const position = useSharedValue(index);
  const start = useSharedValue(index);

  useEffect(() => {
    position.value = withTiming(index, { duration: TRANSITION_MS });
  }, [index, position]);

  // The callbacks run on the UI thread as worklets; the page change is
  // scheduled back to the JS thread with runOnJS.
  const gesture = usePanGesture(
    useMemo(
      () => ({
        activeOffsetX: [-ACTIVATION_OFFSET, ACTIVATION_OFFSET] as [number, number],
        failOffsetY: [-FAIL_OFFSET, FAIL_OFFSET] as [number, number],
        onActivate: () => {
          "worklet";
          // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
          start.value = position.value;
        },
        onUpdate: (event) => {
          "worklet";
          const next = start.value - event.translationX / width;
          // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
          position.value = Math.min(count - 1, Math.max(0, next));
        },
        onDeactivate: (event) => {
          "worklet";
          // A fling moves one page in its direction; otherwise snap to the
          // nearest page.
          const from = Math.round(start.value);
          let target = Math.round(position.value);
          if (event.velocityX < -FLING_VELOCITY) target = from + 1;
          else if (event.velocityX > FLING_VELOCITY) target = from - 1;
          target = Math.min(count - 1, Math.max(0, target));
          // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
          position.value = withTiming(target, { duration: TRANSITION_MS });
          if (target !== index) runOnJS(onIndexChange)(target);
        },
      }),
      [count, width, index, onIndexChange, position, start],
    ),
  );

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -position.value * width }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.viewport}>
        <Animated.View style={[styles.track, { width: width * count }, trackStyle]}>
          {pages.map((page, i) => (
            <View key={i} style={{ width }}>
              {page}
            </View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    overflow: "hidden",
  },
  track: {
    flex: 1,
    flexDirection: "row",
  },
});
