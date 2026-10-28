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
  /**
   * ISO start time of the plan's latest session; absent when it was never
   * tracked. Rendered as day + short month (e.g. "Last tracked 21 Oct"), with
   * the year when it is not the current year.
   */
  lastTrackedAt?: string;
  onTap: () => void;
  onLongPress: () => void;
}

function formatEstimatedDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `≈ ${minutes} min`;
}

function formatLastTracked(iso: string): string {
  const date = new Date(iso);
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  return `Last tracked ${date.toLocaleDateString(undefined, options)}`;
}

/**
 * Presentational home-screen card: the plan title plus two rows, the date it
 * was last tracked ("Never tracked" without sessions) and its estimated
 * duration ("No duration estimate" without completed sessions). All
 * interaction is delegated to the `onTap` / `onLongPress` callbacks; the card
 * holds no state.
 */
export function PlanCard({
  title,
  estimatedDurationSeconds,
  lastTrackedAt,
  onTap,
  onLongPress,
}: PlanCardProps) {
  return (
    <Pressable onPress={onTap} onLongPress={onLongPress} delayLongPress={400}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.detail}>
          {lastTrackedAt !== undefined ? formatLastTracked(lastTrackedAt) : "Never tracked"}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.detail}>
          {estimatedDurationSeconds !== undefined
            ? formatEstimatedDuration(estimatedDurationSeconds)
            : "No duration estimate"}
        </ThemedText>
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
  detail: {
    marginTop: Spacing.one,
    fontSize: 14,
  },
});
