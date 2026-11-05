import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { DatePickerDialog } from "@/components/date-picker-dialog";
import { ThemedText } from "@/components/themed-text";
import { TimePickerDialog } from "@/components/time-picker-dialog";
import { Accent, Spacing, Type } from "@/constants/theme";
import { atLocalDateTime, formatDateLong, formatTimeOfDay } from "@/utils/date";

export interface DateTimeFieldProps {
  label: string;
  /** The instant shown, in the device's local time. */
  value: string;
  /** Called with the chosen moment, to the minute. */
  onChange: (picked: Date) => void;
}

/**
 * A labelled local date and time. The date and the time are two accent-coloured
 * values: tapping the date opens the app's date picker, tapping the time its
 * time picker; each keeps the other half of the value. Dismissing a picker
 * changes nothing. Future moments can be picked: saving reports them.
 */
export function DateTimeField({ label, value, onChange }: DateTimeFieldProps) {
  const [picking, setPicking] = useState<"date" | "time" | null>(null);
  const shown = new Date(value);

  return (
    <View style={styles.row}>
      <ThemedText style={styles.label}>{label}</ThemedText>
      <View style={styles.values}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} date`}
          hitSlop={Spacing.one}
          onPress={() => setPicking("date")}
        >
          <ThemedText style={styles.value}>{formatDateLong(value)}</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} time`}
          hitSlop={Spacing.one}
          onPress={() => setPicking("time")}
        >
          <ThemedText style={styles.value}>{formatTimeOfDay(value)}</ThemedText>
        </Pressable>
      </View>

      {picking === "date" && (
        <DatePickerDialog
          title={`${label} date`}
          value={shown}
          onCancel={() => setPicking(null)}
          onDone={(day) => {
            setPicking(null);
            onChange(atLocalDateTime(day, shown));
          }}
        />
      )}
      {picking === "time" && (
        <TimePickerDialog
          title={`${label} time`}
          value={shown}
          onCancel={() => setPicking(null)}
          onDone={(time) => {
            setPicking(null);
            onChange(atLocalDateTime(shown, time));
          }}
        />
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
    paddingVertical: Spacing.one,
  },
  label: {
    ...Type.label,
  },
  values: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  value: {
    ...Type.label,
    color: Accent,
    fontWeight: "600",
  },
});
