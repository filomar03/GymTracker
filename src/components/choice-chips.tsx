import { Pressable, StyleSheet, View } from "react-native";

import { Accent, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";

export interface ChoiceChipsProps<T extends number> {
  label: string;
  options: readonly T[];
  value: T;
  /** The text of an option's chip. */
  format: (option: T) => string;
  /** Called once per tap on another chip, with its option; the selected chip does nothing. */
  onChange: (option: T) => void;
}

/**
 * Presentational choice of one number: a label and a wrapping row of chips,
 * the selected one filled with the accent colour. Holds no state.
 */
export function ChoiceChips<T extends number>({ label, options, value, format, onChange }: ChoiceChipsProps<T>) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <ThemedText themeColor="textSecondary" style={styles.label}>
        {label}
      </ThemedText>
      <View style={styles.chips}>
        {options.map((option) => {
          const active = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              hitSlop={Spacing.one}
              onPress={() => {
                if (!active) onChange(option);
              }}
              style={[styles.chip, { backgroundColor: active ? Accent : theme.backgroundElement }]}
            >
              <ThemedText
                themeColor={active ? undefined : "textSecondary"}
                style={[styles.chipLabel, active && styles.chipLabelActive]}
              >
                {format(option)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  label: {
    fontSize: 14,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.one,
  },
  chip: {
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
  },
  chipLabel: {
    fontSize: 13,
    lineHeight: 20,
  },
  chipLabelActive: {
    color: "#fff",
    fontWeight: "600",
  },
});
