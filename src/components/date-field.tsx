import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { Accent, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { startOfLocalDay } from "@/utils/date";

export interface DateFieldProps {
  label: string;
  /** Local midnight of the shown day. */
  value: Date;
  /** Earliest and latest days that can be picked (local midnights). */
  minimumDate?: Date;
  maximumDate?: Date;
  /** Called once per pick of another day, with that day's local midnight. */
  onChange: (day: Date) => void;
}

function mediumDate(date: Date): string {
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/**
 * A labelled day picker: the compact inline picker on iOS, and on Android a
 * pressable showing the day that opens the system date dialog. Days outside
 * `minimumDate`..`maximumDate` cannot be chosen (the pickers disable them,
 * and a pick outside is ignored), and re-picking the shown day does nothing.
 */
export function DateField({ label, value, minimumDate, maximumDate, onChange }: DateFieldProps) {
  const scheme = useColorScheme();
  const pick = (date: Date) => {
    const day = startOfLocalDay(date);
    if (minimumDate && day < startOfLocalDay(minimumDate)) return;
    if (maximumDate && day > startOfLocalDay(maximumDate)) return;
    if (day.getTime() !== value.getTime()) onChange(day);
  };

  return (
    <View style={styles.field}>
      <ThemedText themeColor="textSecondary" style={styles.label}>
        {label}
      </ThemedText>
      {Platform.OS === "ios" ? (
        <DateTimePicker
          value={value}
          mode="date"
          display="compact"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          accentColor={Accent}
          themeVariant={scheme === "dark" ? "dark" : "light"}
          onValueChange={(_, date) => pick(date)}
          accessibilityLabel={label}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${mediumDate(value)}`}
          onPress={() =>
            DateTimePickerAndroid.open({
              value,
              mode: "date",
              minimumDate,
              maximumDate,
              onValueChange: (_, date) => pick(date),
            })
          }
        >
          <ThemedView type="backgroundElement" style={styles.button}>
            <ThemedText style={styles.value}>{mediumDate(value)}</ThemedText>
          </ThemedView>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  label: {
    fontSize: 14,
  },
  button: {
    borderRadius: 8,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  value: {
    fontSize: 14,
  },
});
