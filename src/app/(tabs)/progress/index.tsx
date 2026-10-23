import PlaceholderScreen from "@/PlaceholderScreen";

// Progress tab — calendar screen (placeholder).
export default function ProgressIndex() {
  return (
    <PlaceholderScreen
      title="Progress (calendar)"
      targets={[
        { label: "Open a day (stub)", href: "/(tabs)/progress/day/2025-01-15" },
        { label: "Open a session (stub)", href: "/progress/session/1" },
        { label: "Workouts", href: "/(tabs)/workouts" },
      ]}
    />
  );
}
