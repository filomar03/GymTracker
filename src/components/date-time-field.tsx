import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Accent, Spacing } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { atLocalDateTime, formatDateTime } from "@/utils/date";

export interface DateTimeFieldProps {
  label: string;
  /** The instant shown, in the device's local time. */
  value: string;
  /** Called with the chosen moment, to the minute. */
  onChange: (picked: Date) => void;
}

/**
 * A labelled local date and time, changed only through pickers: the compact
 * inline picker on iOS, and on Android a pressable showing the value that
 * opens the system date dialog and then the time dialog. Dismissing either
 * dialog changes nothing. Future moments can be picked: saving reports them.
 */
export function DateTimeField({ label, value, onChange }: DateTimeFieldProps) {
  const scheme = useColorScheme();
  const shown = new Date(value);

  if (Platform.OS === "ios") {
    return (
      <View style={styles.row}>
        <ThemedText style={styles.label}>{label}</ThemedText>
        <DateTimePicker
          value={shown}
          mode="datetime"
          display="compact"
          accentColor={Accent}
          themeVariant={scheme === "dark" ? "dark" : "light"}
          onValueChange={(_, date) => onChange(atLocalDateTime(date, date))}
          accessibilityLabel={label}
        />
      </View>
    );
  }

  const openPickers = () =>
    DateTimePickerAndroid.open({
      value: shown,
      mode: "date",
      onValueChange: (_, day) =>
        DateTimePickerAndroid.open({
          value: atLocalDateTime(day, shown),
          mode: "time",
          onValueChange: (__, time) => onChange(atLocalDateTime(day, time)),
        }),
    });

  const text = formatDateTime(value);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text}`}
      onPress={openPickers}
      style={styles.row}>
      <ThemedText style={styles.label}>{label}</ThemedText>
      <ThemedText type="link" style={styles.value}>
        {text}
      </ThemedText>
    </Pressable>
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
    fontSize: 14,
  },
  value: {
    flexShrink: 1,
    fontSize: 14,
    textAlign: "right",
  },
});
