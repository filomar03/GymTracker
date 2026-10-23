import { useLocalSearchParams } from "expo-router";
import PlaceholderScreen from "@/PlaceholderScreen";

// Tracking screen: record a session for a plan (placeholder).
export default function TrackingScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>();
  return (
    <PlaceholderScreen
      title={`Tracking plan #${programId ?? "?"}`}
      targets={[
        { label: "View this plan (stub)", href: `/workouts/view/${programId ?? "1"}` },
      ]}
    />
  );
}
