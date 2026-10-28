import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";

import { CreateButton } from "@/components/create-button";
import { TabBarButton } from "@/components/tab-bar-button";

// Top-level tab group: Workouts (home) and Progress.
// Rendered as a tab navbar per the navigation structure spec. The Workouts
// tab carries its title and the "+" create action in the app bar; the
// Progress tab is a nested stack (calendar → day) with its own app bar.
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarButton: (props) => <TabBarButton {...props} /> }}>
      <Tabs.Screen
        name="workouts"
        options={{
          title: "Workout plans",
          headerRight: () => <CreateButton />,
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{ ios: "dumbbell.fill", android: "fitness_center" }}
              size={size}
              tintColor={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: "Progress",
          // The progress stack renders its own app bar.
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{ ios: "chart.line.uptrend.xyaxis", android: "monitoring" }}
              size={size}
              tintColor={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
