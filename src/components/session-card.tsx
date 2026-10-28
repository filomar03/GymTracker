import { Pressable, StyleSheet } from "react-native";

import { Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export interface SessionCardProps {
  workoutTitle: string;
  /** ISO start time; rendered as a localized hour + minute. */
  startedAt: string;
  /**
   * Duration in seconds; absent while the session is in progress. Rendered
   * as whole minutes (e.g. "≈ 52 min").
   */
  durationSeconds?: number;
  onPress: () => void;
  onLongPress: () => void;
}

function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `≈ ${minutes} min`;
}

function formatStartTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/**
 * Presentational day-screen card: the workout title, its start time, and its
 * duration ("In progress" while unfinished). Styled like `PlanCard`; tap and
 * long-press are delegated to `onPress` / `onLongPress`.
 */
export function SessionCard({
  workoutTitle,
  startedAt,
  durationSeconds,
  onPress,
  onLongPress,
}: SessionCardProps) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} accessibilityRole="button">
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText style={styles.title}>{workoutTitle}</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.detail}>
          {formatStartTime(startedAt)}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.detail}>
          {durationSeconds !== undefined ? formatDuration(durationSeconds) : "In progress"}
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
