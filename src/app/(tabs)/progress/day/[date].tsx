import { useLocalSearchParams } from "expo-router";
import PlaceholderScreen from "@/PlaceholderScreen";

// Day screen: shows sessions for a given date (placeholder).
export default function DayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  return (
    <PlaceholderScreen
      title={`Day: ${date ?? "?"}`}
      targets={[
        { label: "Open a session (stub)", href: "/progress/session/1" },
      ]}
    />
  );
}
