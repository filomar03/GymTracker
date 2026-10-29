import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { CenteredMessage } from "@/components/centered-message";
import { attempt, showConfirm } from "@/components/dialog";
import { GraphsView } from "@/components/graphs-view";
import { ReplayView, type ReplayChanges } from "@/components/replay-view";
import { SwipePager } from "@/components/swipe-pager";
import { ThemedText } from "@/components/themed-text";
import { TopTabBar } from "@/components/top-tab-bar";
import { Accent, Spacing } from "@/constants/theme";
import { deleteSession, getSessionReplay, setFeedback, updateSet } from "@/services/tracking";
import type { SessionReplay } from "@/services/types";
import { formatFullDate } from "@/utils/date";

type TabKey = "replay" | "graphs";

const TABS: { key: TabKey; label: string }[] = [
  { key: "replay", label: "Replay" },
  { key: "graphs", label: "Graphs" },
];

/**
 * Session detail: a Replay tab (recorded values, editable) and a Graphs tab
 * (per-exercise progress across the plan chain). The title links to the view
 * of the session's plan version, where an archived version can be reactivated. Switch tabs from the tab
 * bar or by swiping horizontally; both slide between the pages. Deleting from
 * Replay always returns to the Progress calendar, also when opened from a day
 * screen.
 */
export default function SessionScreen() {
  const { sessionId, startedAt } = useLocalSearchParams<{ sessionId: string; startedAt?: string }>();
  const id = Number(sessionId);
  // undefined until the first load; null when the session does not exist.
  const [replay, setReplay] = useState<SessionReplay | null | undefined>(undefined);
  const [tab, setTab] = useState<TabKey>("replay");

  const load = useCallback(() => {
    attempt("Could not load session", () => setReplay(getSessionReplay(id)));
  }, [id]);

  useFocusEffect(load);

  // Stable so the pager's swipe gesture is not rebuilt on every render.
  const selectPage = useCallback((i: number) => setTab(TABS[i].key), []);

  // Throws on the first service error; the view shows it and stays in edit mode.
  const save = useCallback(
    (changes: ReplayChanges) => {
      try {
        for (const c of changes.sets) {
          updateSet(id, c.exercise + 1, c.setIdx, { reps: c.reps, weight: c.weight });
        }
        for (const f of changes.feedback) setFeedback(id, f.exercise + 1, f.text);
      } finally {
        load();
      }
    },
    [id, load],
  );

  if (replay === undefined) return null;

  if (replay === null) return <CenteredMessage text="Session not found" />;

  const date = startedAt ? formatFullDate(new Date(startedAt)) : "";

  // Confirm, delete, then back to the calendar: dismissTo also pops a day
  // screen below, so its list never changes under the user.
  const confirmDelete = () =>
    showConfirm(
      "Delete this session?",
      `"${replay.workoutTitle}" and its recorded data will be removed.`,
      "Delete",
      () => {
        if (attempt("Could not delete session", () => deleteSession(id))) router.dismissTo("/progress");
      },
      true,
    );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="link" onPress={() => router.push(`/workouts/view/${replay.planId}`)}>
          <ThemedText type="title" style={styles.titleLink}>
            {replay.workoutTitle}
          </ThemedText>
        </Pressable>
        {date !== "" && <ThemedText themeColor="textSecondary">{date}</ThemedText>}
      </View>
      <TopTabBar tabs={TABS} selected={tab} onSelect={setTab} />
      <SwipePager
        index={TABS.findIndex((t) => t.key === tab)}
        onIndexChange={selectPage}>
        <ReplayView replay={replay} onSave={save} onDelete={confirmDelete} />
        <GraphsView replay={replay} startedAt={startedAt} />
      </SwipePager>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    padding: Spacing.three,
    gap: Spacing.one,
  },
  titleLink: {
    color: Accent,
  },
});
