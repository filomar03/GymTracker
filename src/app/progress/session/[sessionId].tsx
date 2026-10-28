import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import { showDialog } from "@/components/dialog";
import { GraphsView } from "@/components/graphs-view";
import { ReplayView, type ReplayChanges } from "@/components/replay-view";
import { SwipePager } from "@/components/swipe-pager";
import { ThemedText } from "@/components/themed-text";
import { TopTabBar } from "@/components/top-tab-bar";
import { Spacing } from "@/constants/theme";
import { getSessionReplay, setFeedback, updateSet } from "@/services/tracking";
import type { SessionReplay } from "@/services/types";

type TabKey = "replay" | "graphs";

const TABS: { key: TabKey; label: string }[] = [
  { key: "replay", label: "Replay" },
  { key: "graphs", label: "Graphs" },
];

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Session detail: a Replay tab (recorded values, editable) and a Graphs tab
 * (per-exercise progress across the plan chain). Switch tabs from the tab
 * bar or by swiping horizontally; both slide between the pages.
 */
export default function SessionScreen() {
  const { sessionId, startedAt } = useLocalSearchParams<{ sessionId: string; startedAt?: string }>();
  const id = Number(sessionId);
  // undefined until the first load; null when the session does not exist.
  const [replay, setReplay] = useState<SessionReplay | null | undefined>(undefined);
  const [tab, setTab] = useState<TabKey>("replay");

  const load = useCallback(() => {
    try {
      setReplay(getSessionReplay(id));
    } catch (err) {
      showDialog("Could not load session", err instanceof Error ? err.message : String(err));
    }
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

  if (replay === null) {
    return (
      <View style={styles.message}>
        <ThemedText themeColor="textSecondary">Session not found</ThemedText>
      </View>
    );
  }

  const date = startedAt ? formatDate(startedAt) : "";

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <ThemedText type="title">{replay.workoutTitle}</ThemedText>
        {date !== "" && <ThemedText themeColor="textSecondary">{date}</ThemedText>}
      </View>
      <TopTabBar tabs={TABS} selected={tab} onSelect={setTab} />
      <SwipePager
        index={TABS.findIndex((t) => t.key === tab)}
        onIndexChange={selectPage}>
        <ReplayView replay={replay} onSave={save} />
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
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.three,
  },
});
