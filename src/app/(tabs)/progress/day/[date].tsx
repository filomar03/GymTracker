import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { attempt, showConfirm } from "@/components/dialog";
import { SummaryCard } from "@/components/summary-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useInProgressSessionChange } from "@/hooks/use-in-progress-session";
import { deleteSession, getDaySessions } from "@/services/tracking";
import type { SessionSummary } from "@/services/types";
import { formatFullDate, formatMinutes } from "@/utils/date";
import { sessionRoute } from "@/utils/routes";

/** Localized long date for a `YYYY-MM-DD` string, or the string itself when invalid. */
function formatTitle(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return formatFullDate(new Date(year, month - 1, day)) || date;
}

function formatStartTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// Day screen: the sessions that started on `date`, oldest first. Opened
// for a date with exactly one session (e.g. a deep link), it forwards to
// that session instead.
export default function DayScreen() {
  const { date = "" } = useLocalSearchParams<{ date: string }>();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const firstLoadRef = useRef(true);

  const load = useCallback(() => {
    const isFirstLoad = firstLoadRef.current;
    firstLoadRef.current = false;
    let loaded: SessionSummary[] = [];
    attempt("Could not load sessions", () => {
      loaded = getDaySessions(date);
    });
    // Forward only on the first load (replace keeps this screen out of
    // the back stack); later refetches that shrink to one stay here.
    if (isFirstLoad && loaded.length === 1) {
      router.replace(sessionRoute(loaded[0]));
    } else {
      setSessions(loaded);
    }
  }, [date]);
  useFocusEffect(load);
  // Completing the session in progress from the Resume card adds it to
  // today's list: reload then.
  useInProgressSessionChange(load);

  // Long-press: confirm, delete, then reload the list in place.
  const confirmDelete = (session: SessionSummary) =>
    showConfirm(
      "Delete this session?",
      `"${session.workoutTitle}" and its recorded data will be removed.`,
      "Delete",
      () =>
        attempt("Could not delete session", () => {
          deleteSession(session.id);
          setSessions(getDaySessions(date));
        }),
      true,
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
              <SummaryCard
                key={session.id}
                title={session.workoutTitle}
                details={
                  session.durationSeconds !== undefined
                    ? [formatStartTime(session.startedAt), formatMinutes(session.durationSeconds)]
                    : [formatStartTime(session.startedAt)]
                }
                onPress={() => router.push(sessionRoute(session))}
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
