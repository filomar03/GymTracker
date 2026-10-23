import PlaceholderScreen from "@/PlaceholderScreen";

// Create a new workout plan (placeholder).
export default function CreateScreen() {
  return (
    <PlaceholderScreen
      title="Create workout"
      targets={[{ label: "Back to home", href: "/(tabs)/workouts" }]}
    />
  );
}
