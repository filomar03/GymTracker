import { Pressable, StyleSheet, View } from "react-native";

import { Accent, Spacing, Type } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";

export interface TopTabBarProps<K extends string> {
  tabs: { key: K; label: string }[];
  selected: K;
  onSelect: (key: K) => void;
}

/**
 * Presentational top tab bar: equal-width tabs, an accent underline marks
 * the selected one. Holds no state.
 */
export function TopTabBar<K extends string>({ tabs, selected, onSelect }: TopTabBarProps<K>) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { borderBottomColor: theme.backgroundSelected }]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const active = tab.key === selected;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab.key)}
            style={[styles.tab, active && styles.tabActive]}
          >
            <ThemedText
              themeColor={active ? "text" : "textSecondary"}
              style={[styles.label, active && styles.labelActive]}
            >
              {tab.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: Spacing.two,
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  tabActive: {
    borderBottomColor: Accent,
  },
  label: {
    ...Type.body,
  },
  labelActive: {
    fontWeight: "600",
  },
});
