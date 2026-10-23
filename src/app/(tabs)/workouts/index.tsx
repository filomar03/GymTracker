import PlaceholderScreen from "@/PlaceholderScreen";

// Workouts tab — home screen (placeholder).
export default function WorkoutsIndex() {
  return (
    <PlaceholderScreen
      title="Workouts (home)"
      targets={[
        { label: "Create workout", href: "/workouts/create" },
        { label: "View a plan (stub)", href: "/workouts/view/1" },
        { label: "Edit a plan (stub)", href: "/workouts/edit/1" },
        { label: "Track a plan (stub)", href: "/workouts/tracking/1" },
        { label: "Progress", href: "/(tabs)/progress" },
      ]}
    />
  );
}
