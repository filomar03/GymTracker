import { Redirect } from "expo-router";

// Root entry: redirect into the tab layout so the app lands on the
// Workouts home screen.
export default function Root() {
  return <Redirect href="/(tabs)/workouts" />;
}
