import { View } from "react-native";

type Pick = (event: unknown, date: Date) => void;

interface AndroidPicker {
  value: Date;
  mode: "date" | "time";
  onValueChange: Pick;
}

/** The Android dialogs opened so far, oldest first. */
let opened: AndroidPicker[] = [];

/**
 * Stands in for the native picker (design D10): on iOS a host View that keeps
 * every prop, so tests read `value` and `mode` and fire `valueChange`; on
 * Android a record of the dialogs asked for, which `androidPickers` hands over.
 */
export default function DateTimePicker(props: Record<string, unknown>) {
  return <View accessible {...props} />;
}

export const DateTimePickerAndroid = {
  open: (picker: AndroidPicker) => {
    opened.push(picker);
  },
};

export function androidPickers(): AndroidPicker[] {
  return opened;
}

export function resetDateTimePicker(): void {
  opened = [];
}
