import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable, StyleSheet } from "react-native";

import { Accent, Alert, OnAccent, Radius, Size } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface IconButtonProps {
  /** The platform symbol, e.g. `{ ios: "trash", android: "delete" }`. */
  symbol: SymbolViewProps["name"];
  /** What the button does; also its accessibility label. */
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** `soft` puts a round soft background behind the icon, `accent` a filled accent one, `alert` a filled red one. */
  variant?: "plain" | "soft" | "accent" | "alert";
  /** Icon colour; the text colour by default. */
  tint?: string;
}

/**
 * A round icon-only button with a comfortable touch target. The label is its
 * accessibility label, since an icon has no text of its own. Holds no state.
 */
export function IconButton({ symbol, label, onPress, disabled = false, variant = "plain", tint }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        variant === "soft" && { backgroundColor: theme.field },
        variant === "accent" && { backgroundColor: Accent },
        variant === "alert" && { backgroundColor: Alert },
        (pressed || disabled) && { opacity: disabled ? 0.35 : 0.6 },
      ]}
    >
      <SymbolView name={symbol} size={Size.icon} tintColor={tint ?? (variant === "accent" || variant === "alert" ? OnAccent : theme.text)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: Size.iconButton,
    height: Size.iconButton,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
