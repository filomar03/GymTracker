import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";

import { useTheme } from "@/hooks/use-theme";

export interface CloseButtonProps {
  onPress: () => void;
}

/**
 * An X action for an app bar (rendered through a screen's `headerRight`
 * option). What closing means is up to `onPress`; holds no state.
 */
export function CloseButton({ onPress }: CloseButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        opacity: pressed ? 0.6 : undefined,
      })}
    >
      <SymbolView name={{ ios: "xmark", android: "close" }} size={22} tintColor={theme.text} />
    </Pressable>
  );
}
