import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet } from "react-native";

import { Radius, Size, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/**
 * The empty card that ends the home list: only a centred plus, and tapping it
 * is how a plan is created. Holding it does nothing. Holds no state.
 */
export function NewPlanCard({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Create plan"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { borderColor: theme.backgroundSelected },
        pressed && { backgroundColor: theme.backgroundElement },
      ]}
    >
      <SymbolView name={{ ios: "plus", android: "add" }} size={Size.icon} tintColor={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: Size.appBarHeight,
    borderRadius: Radius.medium,
    borderWidth: 2,
    borderStyle: "dashed",
    padding: Spacing.three,
    alignItems: "center",
    justifyContent: "center",
  },
});
