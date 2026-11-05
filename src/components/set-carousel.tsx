import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/** Whole transition, as the tab pager's; half slides the old set out, half the new one in. */
const TRANSITION_MS = 250;
/** How far a set travels while sliding, as a share of the carousel's width. */
const TRAVEL = 0.4;

export interface SetCarouselProps {
  /** Index of the item to show. */
  index: number;
  /** Renders item `i`; only the shown item is mounted. */
  renderItem: (i: number) => ReactNode;
}

/**
 * One item at a time, changed with a horizontal slide and fade: on a change
 * of `index` the shown item slides out towards the side it leaves by (left
 * when moving forward, right when moving back) while fading, then the new
 * item slides in from the other side. Only the shown item is mounted, so the
 * carousel is as tall as that item. No gesture: the caller changes `index`.
 */
export function SetCarousel({ index, renderItem }: SetCarouselProps) {
  // The item on screen; it trails `index` until the slide-out has finished.
  const [shown, setShown] = useState(index);
  // +1 when the last change moved forward, -1 when it moved back.
  const direction = useRef(1);
  const width = useRef(0);
  const offset = useSharedValue(0);
  const opacity = useSharedValue(1);

  // A change of `index`: slide the shown item out, then swap it.
  useEffect(() => {
    if (index === shown) return;
    direction.current = index > shown ? 1 : -1;
    const travel = width.current * TRAVEL;
    const half = { duration: TRANSITION_MS / 2 };
    cancelAnimation(offset);
    cancelAnimation(opacity);
    opacity.value = withTiming(0, half);
    offset.value = withTiming(-direction.current * travel, half, (finished) => {
      "worklet";
      if (finished) runOnJS(setShown)(index);
    });
  }, [index, shown, offset, opacity]);

  // The swap: the new item starts on the side it comes from and slides in.
  // In a layout effect, so it is placed before it is painted; the swap only
  // sets state, so this always runs after the slide-out has ended.
  const swapped = useRef(shown);
  useLayoutEffect(() => {
    if (swapped.current === shown) return;
    swapped.current = shown;
    const half = { duration: TRANSITION_MS / 2 };
    // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
    offset.value = direction.current * width.current * TRAVEL;
    offset.value = withTiming(0, half);
    // eslint-disable-next-line react-hooks/immutability -- shared value, mutated by design
    opacity.value = withTiming(1, half);
  }, [shown, offset, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: offset.value }],
  }));

  return (
    <View
      style={{ overflow: "hidden" }}
      onLayout={(event) => {
        width.current = event.nativeEvent.layout.width;
      }}
    >
      <Animated.View style={style}>{renderItem(shown)}</Animated.View>
    </View>
  );
}
