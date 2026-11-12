import { router } from "expo-router";
import { BottomTabBar, type BottomTabBarProps } from "expo-router/js-tabs";
import { Pressable, StyleSheet, View } from "react-native";

import { Accent, Spacing, Type, Radius } from "@/constants/theme";
import { showInProgressChoice } from "@/components/in-progress-choice";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useInProgressSession } from "@/hooks/use-in-progress-session";
import { useTheme } from "@/hooks/use-theme";
import type { InProgressSession } from "@/services/types";
import { formatStartedAt } from "@/utils/date";

export interface ResumeCardProps {
  planTitle: string;
  /** The start-time line, e.g. "Started today at 14:32". */
  startedLabel: string;
  onPress: () => void;
  onLongPress: () => void;
}

/**
 * Compact card for the session in progress (home screen): an accent stripe,
 * a "Resume" label, and one line naming the plan and its start time. Kept
 * visually distinct from the plan cards. Tap and long-press are delegated to
 * the callbacks; the card holds no state.
 */
export function ResumeCard({ planTitle, startedLabel, onPress, onLongPress }: ResumeCardProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      accessibilityRole="button"
      accessibilityLabel={`Resume ${planTitle}, ${startedLabel}`}
    >
      {({ pressed }) => (
        <ThemedView type="backgroundElement" style={[styles.card, pressed && { opacity: 0.8 }]}>
          <View style={styles.stripe} />
          <View style={styles.text}>
            <ThemedText style={styles.label}>Resume</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.detail} numberOfLines={1}>
              {planTitle} · {startedLabel}
            </ThemedText>
          </View>
          <ThemedText style={styles.chevron}>›</ThemedText>
        </ThemedView>
      )}
    </Pressable>
  );
}

export interface ResumeFooterProps {
  /** The session in progress; nothing is rendered when null. */
  session: InProgressSession | null;
  /** Runs after the session is completed or discarded from the hold dialog. */
  onChanged: () => void;
}

/**
 * The Resume card behind a divider: tap opens tracking, hold presents the
 * in-progress choice with Edit (the session's detail screen).
 */
export function ResumeFooter({ session, onChanged }: ResumeFooterProps) {
  const theme = useTheme();
  if (!session) return null;
  return (
    <View style={[styles.footer, { borderTopColor: theme.backgroundSelected }]}>
      <ResumeCard
        planTitle={session.planTitle}
        startedLabel={formatStartedAt(session.startedAt)}
        onPress={() => router.push(`/workouts/tracking/${session.planId}`)}
        onLongPress={() => showInProgressChoice(session, onChanged, { edit: true })}
      />
    </View>
  );
}

/**
 * The default tab bar with the shared Resume card stacked above it. Being
 * outside the tab scenes, the card stays still while they slide, and the
 * scenes shrink to sit above it. Shown on every tab screen, nested ones (the
 * Progress day screen) included; screens pushed on the root stack cover the
 * whole tabs navigator, card included.
 */
export function ResumeTabBar(props: BottomTabBarProps) {
  const { inProgress, refresh } = useInProgressSession();
  return (
    <>
      <ResumeFooter session={inProgress} onChanged={refresh} />
      <BottomTabBar {...props} />
    </>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radius.medium,
    paddingVertical: Spacing.two,
    paddingRight: Spacing.three,
    overflow: "hidden",
  },
  stripe: {
    alignSelf: "stretch",
    width: 4,
    marginVertical: -Spacing.two,
    marginRight: Spacing.three,
    backgroundColor: Accent,
  },
  text: {
    flex: 1,
  },
  label: {
    color: Accent,
    ...Type.bodySmall,
    fontWeight: "600",
  },
  detail: {
    ...Type.small,
  },
  chevron: {
    color: Accent,
    ...Type.glyph,
    marginLeft: Spacing.two,
  },
});
