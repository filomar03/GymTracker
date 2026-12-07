import { Tabs } from "expo-router";
import { Dimensions, Easing } from "react-native";
import { SymbolView } from "expo-symbols";

import { ResumeTabBar } from "@/components/resume-card";
import { TabBarButton } from "@/components/tab-bar-button";
import { InProgressSessionProvider } from "@/hooks/use-in-progress-session";

// Full-width slide with no fade, like the stack push of detail screens
// (`stackScreenOptions`, which slides in about 200 ms): the outgoing and
// incoming scenes move together, so the switch reads as one continuous motion.
const slideTransitionSpec = {
  animation: "timing" as const,
  config: { duration: 300, easing: Easing.bezier(0.25, 0.1, 0.25, 1) },
};

// Top-level tab group: Workouts (home) and Progress.
// Rendered as a tab navbar per the navigation structure spec. Both tabs are
// nested stacks that render their own app bar, so the headers match. The
// shared Resume card sits above the tab bar, fed by the in-progress session
// provider that both tab screens read.
export default function TabsLayout() {
  return (
    <InProgressSessionProvider>
      <Tabs
        tabBar={(props) => <ResumeTabBar {...props} />}
        screenOptions={{
          tabBarButton: (props) => <TabBarButton {...props} />,
          transitionSpec: slideTransitionSpec,
          sceneStyleInterpolator: ({ current }) => {
            const { width } = Dimensions.get("window");
            return {
              sceneStyle: {
                transform: [
                  {
                    translateX: current.progress.interpolate({
                      inputRange: [-1, 0, 1],
                      outputRange: [-width, 0, width],
                    }),
                  },
                ],
              },
            };
          },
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
    </InProgressSessionProvider>
  );
}
