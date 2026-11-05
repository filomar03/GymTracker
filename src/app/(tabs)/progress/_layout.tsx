import { Stack } from "expo-router";

import { renderAppBar } from "@/components/app-bar";

// Progress tab stack: the calendar, with the day screen pushed inside the
// tab (back arrow, tab bar still visible). The day screen sets its own
// title from its date.
export default function ProgressLayout() {
  return (
    <Stack screenOptions={{ header: renderAppBar }}>
      <Stack.Screen name="index" options={{ title: "Progress" }} />
      <Stack.Screen name="day/[date]" />
    </Stack>
  );
}
