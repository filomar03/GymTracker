import { useContext, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/**
 * The bar holding a screen's primary action at the bottom. It sits below the
 * scroll area in the screen's column (not over it), so the content always ends
 * above it and the action never needs scrolling to.
 */
export function ActionFooter({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  return (
    <View
      style={[
        styles.footer,
        { backgroundColor: theme.background, borderTopColor: theme.border, paddingBottom: Spacing.two + (insets?.bottom ?? 0) },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
});
