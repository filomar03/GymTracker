import { Tabs } from "expo-router";

import { CreateButton } from "@/components/create-button";

// Top-level tab group: Workouts (home) and Progress.
// Rendered as a tab navbar per the navigation structure spec. The Workouts
// tab carries its title and the "+" create action in the app bar.
export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen
        name="workouts"
        options={{
          title: "Workout plans",
          headerRight: () => <CreateButton />,
        }}
      />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
    </Tabs>
  );
}
