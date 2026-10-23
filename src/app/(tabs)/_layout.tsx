import { Tabs } from "expo-router";

// Top-level tab group: Workouts (home) and Progress.
// Rendered as a tab navbar per the navigation structure spec.
export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="workouts" options={{ title: "Workouts" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
    </Tabs>
  );
}
