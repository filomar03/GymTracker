import { Pressable, StyleSheet, View } from "react-native";

import { Accent, OnAccent, Radius, Size, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Accessibility label naming what it switches. */
  label: string;
  disabled?: boolean;
}

/** The app's own on/off switch: an accent track when on, a soft one when off. */
export function Toggle({ value, onValueChange, label, disabled = false }: ToggleProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={Spacing.two}
      onPress={() => onValueChange(!value)}
      style={[
        styles.track,
        { backgroundColor: value ? Accent : theme.backgroundSelected },
        disabled && styles.disabled,
      ]}
    >
      <View style={[styles.thumb, { backgroundColor: OnAccent }, value ? styles.thumbOn : styles.thumbOff]} />
    </Pressable>
  );
}

const MARGIN = (Size.toggleHeight - Size.toggleThumb) / 2;

const styles = StyleSheet.create({
  track: {
    width: Size.toggleWidth,
    height: Size.toggleHeight,
    borderRadius: Radius.pill,
    justifyContent: "center",
  },
  thumb: {
    width: Size.toggleThumb,
    height: Size.toggleThumb,
    borderRadius: Radius.pill,
  },
  thumbOn: {
    alignSelf: "flex-end",
    marginRight: MARGIN,
  },
  thumbOff: {
    alignSelf: "flex-start",
    marginLeft: MARGIN,
  },
  disabled: {
    opacity: 0.4,
  },
});
