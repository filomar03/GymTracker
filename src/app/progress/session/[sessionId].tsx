import { useLocalSearchParams } from "expo-router";
import PlaceholderScreen from "@/PlaceholderScreen";

// Session detail screen (placeholder): replay + graphs tabs will be real later.
export default function SessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  return (
    <PlaceholderScreen
      title={`Session #${sessionId ?? "?"}`}
      targets={[
        { label: "Back to progress", href: "/(tabs)/progress" },
      ]}
    />
  );
}
