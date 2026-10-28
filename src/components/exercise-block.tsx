import { StyleSheet } from "react-native";

import { Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import type { ExerciseBlock as ExerciseBlockData } from "@/services/types";

export interface ExerciseBlockProps {
  exercise: ExerciseBlockData;
}

/**
 * Presentational, read-only exercise card: name, tips (when present), and
 * "sets × reps · rest N s". Holds no state.
 */
export function ExerciseBlock({ exercise }: ExerciseBlockProps) {
  const { name, tips, sets, reps, restSecs } = exercise;
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText style={styles.name}>{name}</ThemedText>
      {tips ? (
        <ThemedText themeColor="textSecondary" style={styles.tips}>
          {tips}
        </ThemedText>
      ) : null}
      <ThemedText style={styles.prescription}>
        {`${sets} × ${reps} · rest ${restSecs} s`}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  name: {
    fontSize: 18,
    fontWeight: "600",
  },
  tips: {
    fontSize: 14,
  },
  prescription: {
    fontSize: 14,
  },
});
