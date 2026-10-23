import { useLocalSearchParams } from "expo-router";
import PlaceholderScreen from "@/PlaceholderScreen";

// Edit a workout plan (placeholder).
export default function EditScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>();
  return (
    <PlaceholderScreen
      title={`Edit plan #${programId ?? "?"}`}
      targets={[
        { label: "View this plan (stub)", href: `/workouts/view/${programId ?? "1"}` },
      ]}
    />
  );
}
