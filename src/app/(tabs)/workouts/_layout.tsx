import { Stack } from "expo-router";

import { CreateButton } from "@/components/create-button";

// Workouts tab stack: hosts the home screen so its app bar is the same
// native stack header as the Progress tab's (matching height and title
// style). Carries the title and the "+" create action.
export default function WorkoutsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: "Workout plans", headerRight: () => <CreateButton /> }}
      />
    </Stack>
  );
}
