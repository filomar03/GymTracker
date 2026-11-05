import { Pressable, StyleSheet } from "react-native";

import { Spacing, Type, Radius } from "@/constants/theme";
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
    borderRadius: Radius.medium,
    padding: Spacing.three,
  },
  title: {
    ...Type.subheading,
    fontWeight: "600",
  },
  detail: {
    marginTop: Spacing.one,
    ...Type.label,
  },
});
