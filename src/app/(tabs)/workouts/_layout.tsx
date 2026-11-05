import { Stack } from "expo-router";

import { renderAppBar } from "@/components/app-bar";

// Workouts tab stack: hosts the home screen under the shared app bar. Creating
// a plan is the "new plan" card at the end of the list, not an app-bar action.
export default function WorkoutsLayout() {
  return (
    <Stack screenOptions={{ header: renderAppBar }}>
      <Stack.Screen name="index" options={{ title: "Workout plans" }} />
    </Stack>
  );
}
