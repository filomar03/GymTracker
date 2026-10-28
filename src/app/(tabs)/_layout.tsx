import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";

import { TabBarButton } from "@/components/tab-bar-button";

// Top-level tab group: Workouts (home) and Progress.
// Rendered as a tab navbar per the navigation structure spec. Both tabs are
// nested stacks that render their own app bar, so the headers match.
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarButton: (props) => <TabBarButton {...props} />,
        // Slide the screens slightly toward the selected tab when switching.
        animation: "shift",
      }}>
      <Tabs.Screen
        name="workouts"
        options={{
          title: "Workout plans",
          // The workouts stack renders its own app bar.
          headerShown: false,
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
