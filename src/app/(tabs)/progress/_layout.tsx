import { Stack } from "expo-router";

import { stackScreenOptions } from "@/components/app-bar";

// A deep link into the stack (e.g. a day) puts the calendar under it, so
// Back always has the calendar to land on.
export const unstable_settings = {
  anchor: "index",
};

// Progress tab stack: the calendar, with the day screen pushed inside the
// tab (back arrow, tab bar still visible). The day screen sets its own
// title from its date.
export default function ProgressLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: "Progress" }} />
      <Stack.Screen name="day/[date]" />
    </Stack>
  );
}
