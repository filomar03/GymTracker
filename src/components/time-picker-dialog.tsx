import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { PickerModal } from "@/components/picker-modal";
import { StepButton } from "@/components/step-button";
import { ThemedText } from "@/components/themed-text";
import { Spacing, Type } from "@/constants/theme";
import { pad2, stepHour, stepMinute } from "@/utils/time-step";

export interface TimePickerDialogProps {
  title: string;
  /** The time shown first and picked until it is changed. */
  value: Date;
  onCancel: () => void;
  /** The picked time of day; the date part is `value`'s. */
  onDone: (time: Date) => void;
}

/**
 * A modal time picker: an hour stepper (00-23) and a minute stepper (00-59),
 * each moving by one and wrapping, with no typing. Mount it only while open.
 */
export function TimePickerDialog({ title, value, onCancel, onDone }: TimePickerDialogProps) {
  const [hour, setHour] = useState(value.getHours());
  const [minute, setMinute] = useState(value.getMinutes());

  const done = () => {
    const time = new Date(value.getTime());
    time.setHours(hour, minute, 0, 0);
    onDone(time);
  };

  return (
    <PickerModal title={title} onCancel={onCancel} onDone={done}>
      <View style={styles.row}>
        <View style={styles.unit}>
          <StepButton glyph="−" label="Fewer hours" onPress={() => setHour((h) => stepHour(h, -1))} />
          <ThemedText accessibilityLabel={`Hour ${pad2(hour)}`} style={styles.value}>
            {pad2(hour)}
          </ThemedText>
          <StepButton glyph="+" label="More hours" onPress={() => setHour((h) => stepHour(h, 1))} />
        </View>
        <ThemedText style={styles.colon}>:</ThemedText>
        <View style={styles.unit}>
          <StepButton glyph="−" label="Fewer minutes" onPress={() => setMinute((m) => stepMinute(m, -1))} />
          <ThemedText accessibilityLabel={`Minute ${pad2(minute)}`} style={styles.value}>
            {pad2(minute)}
          </ThemedText>
          <StepButton glyph="+" label="More minutes" onPress={() => setMinute((m) => stepMinute(m, 1))} />
        </View>
      </View>
    </PickerModal>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.one,
  },
  unit: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  value: {
    ...Type.heading,
    minWidth: Spacing.five + Spacing.two,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  colon: {
    ...Type.heading,
  },
});
