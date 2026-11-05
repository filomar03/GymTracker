import type { ColorValue, PressableProps } from "react-native";
import { Ripple } from "@/constants/theme";
import { Pressable } from "react-native";

/** Radius of the Android press ripple, in points. */
const RIPPLE_RADIUS = 28;

type TabBarButtonProps = PressableProps & {
  // Passed by the tab bar for its default button; unused on native.
  href?: string;
  pressColor?: ColorValue;
  pressOpacity?: number;
  hoverEffect?: unknown;
};

/**
 * Tab bar button with a compact Android ripple. The default tab button uses
 * an unbounded borderless ripple that spreads far past the tab; this one
 * keeps it to a circle around the icon and label.
 */
export function TabBarButton({
  href: _href,
  pressColor: _pressColor,
  pressOpacity: _pressOpacity,
  hoverEffect: _hoverEffect,
  android_ripple: _ripple,
  ...props
}: TabBarButtonProps) {
  return (
    <Pressable
      {...props}
      android_ripple={{
        borderless: true,
        radius: RIPPLE_RADIUS,
        color: Ripple,
      }}
    />
  );
}
