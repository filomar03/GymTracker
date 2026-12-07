import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useAppBarActions } from "@/components/app-bar-actions";
import { CenteredMessage } from "@/components/centered-message";
import { attempt, showConfirm } from "@/components/dialog";
import { GraphsView } from "@/components/graphs-view";
import { ReplayView } from "@/components/replay-view";
import { SwipePager } from "@/components/swipe-pager";
import { ThemedText } from "@/components/themed-text";
import { TopTabBar } from "@/components/top-tab-bar";
import { IconButton } from "@/components/icon-button";
import { Accent, Spacing } from "@/constants/theme";
import { useAfterTransition } from "@/hooks/use-after-transition";
import { useFocusLoad } from "@/hooks/use-focus-load";
import { useReplayEdit } from "@/hooks/use-replay-edit";
import { useTheme } from "@/hooks/use-theme";
import { applyReplayChanges, deleteSession, getSessionReplay } from "@/services/tracking";
import type { ReplayChanges, SessionReplay } from "@/services/types";
import { durationSeconds, formatDuration, formatFullDate, formatStartTime } from "@/utils/date";

type TabKey = "replay" | "graphs";

const TABS: { key: TabKey; label: string }[] = [
  { key: "replay", label: "Replay" },
  { key: "graphs", label: "Graphs" },
];

/**
 * Session detail: a header with the workout title and the session's date,
 * start time and duration, then a Replay tab (recorded values, editable) and a Graphs tab
 * (per-exercise progress across the plan chain). The title links to the view
 * of the session's plan version, where an archived version can be reactivated. Switch tabs from the tab
 * bar or by swiping horizontally; both slide between the pages. Deleting from
 * Replay always returns to the Progress calendar, also when opened from a day
 * screen. Edit and Delete are icon actions in the app bar (Save and Cancel
 * while editing); the edit state lives here, above the Replay view.
 *
 * The session in progress shows only when the route comes from the Resume
 * card's Edit (`from=resume`, R-PROG-2b); any other way it is "not found".
 * Then the header says "In progress", only its start is editable, there is
 * no Delete, and Graphs waits for completion.
 *
 * Graphs is built once the screen has slid in, or at once when its tab is
 * chosen first, and then stays built: its reads and charts stay out of the push.
 */
export default function SessionScreen() {
  const { sessionId, from } = useLocalSearchParams<{ sessionId: string; from?: string }>();
  const id = Number(sessionId);
  // undefined until the first load; null when the session does not exist.
  const [replay, setReplay] = useState<SessionReplay | null | undefined>(undefined);
  // Here, not in the detail: this screen mounts with the push.
  const arrived = useAfterTransition();

  const load = useCallback(() => {
    attempt("Could not load session", () => setReplay(getSessionReplay(id)));
  }, [id]);

  // Before the first frame, so the screen slides in filled; again on return.
  useFocusLoad(load);

  // Throws on the first service error; the view shows it and stays in edit mode.
  const save = useCallback(
    (changes: ReplayChanges) => {
      try {
        applyReplayChanges(id, changes);
      } finally {
        load();
      }
    },
    [id, load],
  );

  if (replay === undefined) return null;

  // The session in progress is reachable only from the Resume card (R-PROG-2b).
  if (replay === null || (replay.endedAt === null && from !== "resume")) {
    return <CenteredMessage text="Session not found" />;
  }

  return <SessionDetail id={id} replay={replay} arrived={arrived} onSave={save} />;
}

function SessionDetail({
  id,
  replay,
  arrived,
  onSave,
}: {
  id: number;
  replay: SessionReplay;
  /** Whether the screen has finished sliding in. */
  arrived: boolean;
  onSave: (changes: ReplayChanges) => void;
}) {
  const theme = useTheme();
  const [tab, setTab] = useState<TabKey>("replay");
  // One-way: once built, Graphs stays mounted like every pager page.
  const [graphsBuilt, setGraphsBuilt] = useState(false);
  if (!graphsBuilt && (arrived || tab === "graphs")) setGraphsBuilt(true);
  const edit = useReplayEdit(replay, onSave);

  // Stable so the pager's swipe gesture is not rebuilt on every render.
  const selectPage = useCallback((i: number) => setTab(TABS[i].key), []);

  const inProgress = replay.endedAt === null;

  // "date · start time · duration", local time; "In progress" without an end.
  const duration = durationSeconds(replay.startedAt, replay.endedAt);
  const when = [
    formatFullDate(new Date(replay.startedAt)),
    formatStartTime(replay.startedAt),
    ...(inProgress ? ["In progress"] : duration === undefined ? [] : [formatDuration(duration)]),
  ].join(" · ");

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

  useAppBarActions(
    edit.editing ? (
      <>
        <IconButton symbol={{ ios: "xmark", android: "close" }} label="Cancel" onPress={edit.cancel} />
        <IconButton symbol={{ ios: "checkmark", android: "check" }} label="Save" onPress={edit.save} tint={Accent} />
      </>
    ) : tab === "replay" ? (
      <>
        {/* The session in progress is discarded from the Resume card, not here. */}
        {!inProgress && (
          <IconButton symbol={{ ios: "trash", android: "delete" }} label="Delete" onPress={confirmDelete} tint={theme.destructive} />
        )}
        <IconButton symbol={{ ios: "pencil", android: "edit" }} label="Edit" onPress={edit.start} />
      </>
    ) : null,
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="link" onPress={() => router.push(`/workouts/view/${replay.planId}`)}>
          <ThemedText type="title" style={styles.titleLink}>
            {replay.workoutTitle}
          </ThemedText>
        </Pressable>
        <ThemedText themeColor="textSecondary" style={styles.when}>
          {when}
        </ThemedText>
      </View>
      <TopTabBar tabs={TABS} selected={tab} onSelect={setTab} />
      <SwipePager
        index={TABS.findIndex((t) => t.key === tab)}
        onIndexChange={selectPage}>
        <ReplayView replay={replay} edit={edit} />
        {inProgress ? (
          <CenteredMessage text="Graphs are available once the session is complete" />
        ) : graphsBuilt ? (
          <GraphsView replay={replay} startedAt={replay.startedAt} />
        ) : (
          <View style={styles.screen} />
        )}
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
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  titleLink: {
    color: Accent,
  },
  when: {
    marginTop: Spacing.one,
  },
});
