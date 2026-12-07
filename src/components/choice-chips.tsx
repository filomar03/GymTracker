import { StyleSheet, View } from "react-native";

import { Segmented } from "@/components/segmented";
import { ThemedText } from "@/components/themed-text";
import { Spacing, Type } from "@/constants/theme";

export interface ChoiceChipsProps<T extends string | number> {
  /** Names the group, shown beside it, and is its accessibility label. */
  label: string;
  options: readonly T[];
  value: T;
  /** The text of one option. */
  format: (option: T) => string;
  onChange: (option: T) => void;
}

/**
 * A labelled single choice among a few options (the graphs' "Exercise match",
 * "Period" and "Minimum cut"): the label and a segmented control. Pressing the selected
 * option does nothing. Holds no state.
 */
export function ChoiceChips<T extends string | number>({ label, options, value, format, onChange }: ChoiceChipsProps<T>) {
  return (
    <View style={styles.row}>
      <ThemedText themeColor="textSecondary" style={styles.label}>
        {label}
      </ThemedText>
      <Segmented label={label} options={options} value={value} format={format} onChange={onChange} />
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
    ...Type.label,
  },
});
