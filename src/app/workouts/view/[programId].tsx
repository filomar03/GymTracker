import { useLocalSearchParams } from "expo-router";
import PlaceholderScreen from "@/PlaceholderScreen";

// View a workout plan (placeholder).
export default function ViewScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>();
  return (
    <PlaceholderScreen
      title={`View plan #${programId ?? "?"}`}
      targets={[
        { label: "Edit this plan (stub)", href: `/workouts/edit/${programId ?? "1"}` },
        { label: "Track this plan (stub)", href: `/workouts/tracking/${programId ?? "1"}` },
      ]}
    />
  );
}
