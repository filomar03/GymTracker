import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/dialog";
import { SessionCard } from "@/components/session-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { deleteSession, getDaySessions } from "@/services/tracking";
import type { SessionSummary } from "@/services/types";

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Localized long date for a `YYYY-MM-DD` string (e.g. "Tue 27 Oct 2026"). */
function formatTitle(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Day screen: the sessions that started on `date`, oldest first. Opened
// for a date with exactly one session (e.g. a deep link), it forwards to
// that session instead.
export default function DayScreen() {
  const { date = "" } = useLocalSearchParams<{ date: string }>();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const firstLoadRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      const isFirstLoad = firstLoadRef.current;
      firstLoadRef.current = false;
      let loaded: SessionSummary[];
      try {
        loaded = getDaySessions(date);
      } catch (err) {
        showDialog("Could not load sessions", errorMessage(err));
        setSessions([]);
        return;
      }
      // Forward only on the first load (replace keeps this screen out of
      // the back stack); later refetches that shrink to one stay here.
      if (isFirstLoad && loaded.length === 1) {
        router.replace({
          pathname: "/progress/session/[sessionId]",
          params: { sessionId: String(loaded[0].id), startedAt: loaded[0].startedAt },
        });
        return;
      }
      setSessions(loaded);
    }, [date]),
  );

  // Long-press: confirm, delete, then reload the list in place.
  const confirmDelete = useCallback(
    (session: SessionSummary) => {
      showDialog(
        "Delete this session?",
        `"${session.workoutTitle}" and its recorded data will be removed.`,
        [
          {
            text: "Delete",
            style: "destructive",
            onPress: () => {
              try {
                deleteSession(session.id);
                setSessions(getDaySessions(date));
              } catch (err) {
                showDialog("Could not delete session", errorMessage(err));
              }
            },
          },
          { text: "Cancel", style: "cancel" },
        ],
      );
    },
    [date],
  );

  return (
    <>
      <Stack.Screen options={{ title: formatTitle(date) }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {sessions !== null && sessions.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText themeColor="textSecondary">No sessions on this day</ThemedText>
          </View>
        ) : (
          <View style={styles.list}>
            {sessions?.map((session) => (
              <SessionCard
                key={session.id}
                workoutTitle={session.workoutTitle}
                startedAt={session.startedAt}
                durationSeconds={session.durationSeconds}
                onPress={() =>
                  router.push({
                    pathname: "/progress/session/[sessionId]",
                    params: { sessionId: String(session.id), startedAt: session.startedAt },
                  })
                }
                onLongPress={() => confirmDelete(session)}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    flexGrow: 1,
  },
  list: {
    gap: Spacing.two,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
