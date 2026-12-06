import { StyleSheet } from "react-native";

import { Spacing, Type, Radius } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import type { ExerciseBlock as ExerciseBlockData } from "@/services/types";

/** "1 set", "3 sets". */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

export interface ExerciseBlockProps {
  exercise: ExerciseBlockData;
}

/**
 * Presentational, read-only exercise card: name, tips (when present), and
 * "3 sets · 8 reps · RIR 2 · rest 60 s" (singular for one). Holds no state.
 */
export function ExerciseBlock({ exercise }: ExerciseBlockProps) {
  const { name, tips, sets, reps, restSecs, rir } = exercise;
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText style={styles.name}>{name}</ThemedText>
      {tips ? (
        <ThemedText themeColor="textSecondary" style={styles.tips}>
          {tips}
        </ThemedText>
      ) : null}
      <ThemedText style={styles.prescription}>
        {`${count(sets, "set")} · ${count(reps, "rep")} · RIR ${rir} · rest ${restSecs} s`}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  name: {
    ...Type.subheading,
    fontWeight: "600",
  },
  tips: {
    ...Type.label,
  },
  prescription: {
    ...Type.label,
  },
});
