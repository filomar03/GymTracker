import { Stack } from "expo-router";

import { stackScreenOptions } from "@/components/app-bar";

// Workouts tab stack: hosts the home screen under the shared app bar. Creating
// a plan is the "new plan" card at the end of the list, not an app-bar action.
export default function WorkoutsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: "Workout plans" }} />
    </Stack>
  );
}
