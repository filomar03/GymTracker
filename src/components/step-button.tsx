import { Pressable, StyleSheet } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Radius, Size, Type } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface StepButtonProps {
  /** The glyph, "−" or "+". */
  glyph: string;
  /** Accessibility label, e.g. "More reps for set 1". */
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

/** A small round filled button that steps a number down or up. Holds no state. */
export function StepButton({ glyph, label, onPress, disabled = false }: StepButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: theme.field }, (pressed || disabled) && { opacity: 0.4 }]}
    >
      <ThemedText style={styles.glyph}>{glyph}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: Size.stepButton,
    height: Size.stepButton,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  glyph: {
    ...Type.subheading,
    lineHeight: Type.subheading.fontSize + 2,
  },
});
