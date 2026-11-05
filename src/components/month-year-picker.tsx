import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Accent, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface MonthYearPickerProps {
  year: number;
  /** Calendar month, 1-12. */
  month: number;
  onChange: (year: number, month: number) => void;
  /** Returns to the current month; without it there is no "Today" control. */
  onToday?: () => void;
  /** True when the shown month is the current one; disables "Today". */
  isCurrent?: boolean;
}

function monthName(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: "long" });
}

interface StepperProps {
  label: string;
  /** Fixed label width so the arrows don't shift as the label changes. */
  labelWidth: number;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
}

function Stepper({ label, labelWidth, previousLabel, nextLabel, onPrevious, onNext }: StepperProps) {
  const theme = useTheme();
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={onPrevious}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={previousLabel}
      >
        <SymbolView
          name={{ ios: "chevron.left", android: "chevron_left" }}
          size={20}
          tintColor={theme.text}
        />
      </Pressable>
      <ThemedText style={[styles.stepperLabel, { width: labelWidth }]} numberOfLines={1}>
        {label}
      </ThemedText>
      <Pressable
        onPress={onNext}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={nextLabel}
      >
        <SymbolView
          name={{ ios: "chevron.right", android: "chevron_right" }}
          size={20}
          tintColor={theme.text}
        />
      </Pressable>
    </View>
  );
}

/**
 * Presentational month/year selector: a month stepper that wraps across
 * years (December → January of the next year), a year stepper that keeps
 * the month, and a "Today" button. Holds no state; every change goes
 * through `onChange` / `onToday`.
 */
export function MonthYearPicker({ year, month, onChange, onToday, isCurrent = false }: MonthYearPickerProps) {
  const stepMonth = (delta: number) => {
    const index = year * 12 + (month - 1) + delta;
    onChange(Math.floor(index / 12), (index % 12) + 1);
  };

  return (
    <View style={styles.row}>
      <Stepper
        label={monthName(year, month)}
        labelWidth={104}
        previousLabel="Previous month"
        nextLabel="Next month"
        onPrevious={() => stepMonth(-1)}
        onNext={() => stepMonth(1)}
      />
      <Stepper
        label={String(year)}
        labelWidth={48}
        previousLabel="Previous year"
        nextLabel="Next year"
        onPrevious={() => onChange(year - 1, month)}
        onNext={() => onChange(year + 1, month)}
      />
      {onToday && (
        <Pressable
          onPress={onToday}
          disabled={isCurrent}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go to current month"
          accessibilityState={{ disabled: isCurrent }}
        >
          <ThemedText
            themeColor={isCurrent ? "textSecondary" : undefined}
            style={[styles.today, !isCurrent && styles.todayEnabled]}
          >
            Today
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
  },
  stepperLabel: {
    fontWeight: "600",
    textAlign: "center",
  },
  today: {
    fontWeight: "600",
  },
  todayEnabled: {
    color: Accent,
  },
});
