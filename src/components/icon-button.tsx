import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable, StyleSheet, type PressableProps } from "react-native";

import { HoldDetector } from "@/components/hold-detector";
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
  /**
   * A hold, as a second action next to the tap (blocked by `disabled`, like
   * the tap): the firm pulse and the action as soon as it is recognised, the
   * finger still down (`HoldDetector`). Given for the button's whole life or
   * never: the button is wrapped only when it has a hold.
   */
  onHold?: () => void;
  /** How long (ms) the finger stays down for `onHold`; 500 by default. */
  holdMs?: number;
  accessibilityHint?: string;
  accessibilityActions?: PressableProps["accessibilityActions"];
  onAccessibilityAction?: PressableProps["onAccessibilityAction"];
}

/**
 * A round icon-only button with a comfortable touch target. The label is its
 * accessibility label, since an icon has no text of its own. Holds no state.
 */
export function IconButton({
  symbol,
  label,
  onPress,
  disabled = false,
  variant = "plain",
  tint,
  onHold,
  holdMs = 500,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
}: IconButtonProps) {
  const theme = useTheme();
  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      accessibilityHint={accessibilityHint}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={disabled ? undefined : onAccessibilityAction}
      disabled={disabled}
      onPress={onPress}
      hitSlop={HIT_SLOP}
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
  if (!onHold) return button;
  return (
    <HoldDetector onHold={onHold} holdMs={holdMs} enabled={!disabled} hitSlop={HIT_SLOP}>
      {button}
    </HoldDetector>
  );
}

/** How far (dp) around the icon a tap, or a hold, still counts. */
const HIT_SLOP = 8;

const styles = StyleSheet.create({
  button: {
    width: Size.iconButton,
    height: Size.iconButton,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
