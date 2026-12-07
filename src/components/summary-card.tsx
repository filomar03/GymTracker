import { Pressable, StyleSheet, View } from "react-native";

import { Radius, Size, Spacing, Type } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export interface SummaryCardProps {
  title: string;
  /** Secondary lines under the title, in order. */
  details: string[];
  onPress: () => void;
  onLongPress: () => void;
  /** A small decorative circle of this colour in the top-right corner (a plan's chain colour). */
  markColor?: string;
}

/**
 * Presentational list card (home plans, day sessions): a title over a few
 * secondary detail lines, with an optional colour mark in its top-right
 * corner that screen readers skip. Tap and long-press are delegated to the
 * callbacks; the card holds no state.
 */
export function SummaryCard({ title, details, onPress, onLongPress, markColor }: SummaryCardProps) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} accessibilityRole="button">
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText style={[styles.title, markColor !== undefined && styles.titleBesideMark]}>{title}</ThemedText>
        {details.map((detail, i) => (
          <ThemedText key={i} themeColor="textSecondary" style={styles.detail}>
            {detail}
          </ThemedText>
        ))}
        {markColor !== undefined && (
          <View
            testID="summary-card-mark"
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={[styles.mark, { backgroundColor: markColor }]}
          />
        )}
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
  // Long titles stop short of the mark, keeping 8 dp of clearance from it.
  titleBesideMark: {
    paddingRight: Size.planMark + Spacing.four - Spacing.three + Spacing.two,
  },
  mark: {
    position: "absolute",
    // Centred on the title's first line.
    top: Spacing.three + (Type.subheading.lineHeight - Size.planMark) / 2,
    // A little in from the card's padding, away from the corner.
    right: Spacing.four,
    width: Size.planMark,
    height: Size.planMark,
    borderRadius: Radius.pill,
  },
  detail: {
    marginTop: Spacing.one,
    ...Type.label,
  },
});
