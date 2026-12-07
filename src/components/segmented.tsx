import { Pressable, StyleSheet, View } from "react-native";

import { Accent, OnAccent, Radius, Spacing, Type } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";

export interface SegmentedProps<T extends string | number> {
  /** Names the group for accessibility. */
  label: string;
  options: readonly T[];
  value: T;
  format: (option: T) => string;
  onChange: (option: T) => void;
}

/**
 * A segmented control: the options share one soft track and the selected one
 * is a filled accent segment. A radio group, one radio per option; pressing
 * the selected option does nothing.
 */
export function Segmented<T extends string | number>({ label, options, value, format, onChange }: SegmentedProps<T>) {
  const theme = useTheme();
  return (
    <View
      style={[styles.track, { backgroundColor: theme.field }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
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
            style={[styles.segment, active && { backgroundColor: Accent }]}
          >
            <ThemedText
              themeColor={active ? undefined : "textSecondary"}
              style={[styles.label, active && styles.labelActive]}
            >
              {format(option)}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    borderRadius: Radius.pill,
    padding: Spacing.half,
  },
  segment: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  label: {
    ...Type.small,
  },
  labelActive: {
    color: OnAccent,
    fontWeight: "600",
  },
});
