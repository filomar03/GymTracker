import { Pressable, StyleSheet } from "react-native";

import { Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export interface SummaryCardProps {
  title: string;
  /** Secondary lines under the title, in order. */
  details: string[];
  onPress: () => void;
  onLongPress: () => void;
}

/**
 * Presentational list card (home plans, day sessions): a title over a few
 * secondary detail lines. Tap and long-press are delegated to the callbacks;
 * the card holds no state.
 */
export function SummaryCard({ title, details, onPress, onLongPress }: SummaryCardProps) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} accessibilityRole="button">
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        {details.map((detail, i) => (
          <ThemedText key={i} themeColor="textSecondary" style={styles.detail}>
            {detail}
          </ThemedText>
        ))}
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
