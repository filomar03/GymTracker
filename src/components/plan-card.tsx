import { Pressable, StyleSheet } from "react-native";

import { Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export interface PlanCardProps {
  title: string;
  /**
   * Estimated duration in seconds; absent when the plan has no completed
   * sessions. Rendered as whole minutes (e.g. "≈ 12 min").
   */
  estimatedDurationSeconds?: number;
  onTap: () => void;
  onLongPress: () => void;
}

function formatEstimatedDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `≈ ${minutes} min`;
}

/**
 * Presentational home-screen card: the plan title plus, when known, its
 * estimated duration. All interaction is delegated to the `onTap` /
 * `onLongPress` callbacks; the card holds no state.
 */
export function PlanCard({
  title,
  estimatedDurationSeconds,
  onTap,
  onLongPress,
}: PlanCardProps) {
  return (
    <Pressable onPress={onTap} onLongPress={onLongPress} delayLongPress={400}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        {estimatedDurationSeconds !== undefined && (
          <ThemedText themeColor="textSecondary" style={styles.duration}>
            {formatEstimatedDuration(estimatedDurationSeconds)}
          </ThemedText>
        )}
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: Spacing.three,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
  },
  duration: {
    marginTop: Spacing.one,
    fontSize: 14,
  },
});
