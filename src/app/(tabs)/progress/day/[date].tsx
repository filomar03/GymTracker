import { router, Stack, useFocusEffect, useLocalSearchParams, useNavigation, useRoute } from "expo-router";
import { StackActions } from "expo-router/react-navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { attempt, showConfirm } from "@/components/dialog";
import { SummaryCard } from "@/components/summary-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useInProgressSessionChange } from "@/hooks/use-in-progress-session";
import { deleteSession, getDaySessions } from "@/services/tracking";
import type { SessionSummary } from "@/services/types";
import { formatDuration, formatFullDate, formatStartTime } from "@/utils/date";
import { sessionRoute } from "@/utils/routes";

/** Localized long date for a `YYYY-MM-DD` string, or the string itself when invalid. */
function formatTitle(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return formatFullDate(new Date(year, month - 1, day)) || date;
}

// Day screen: the sessions that started on `date`, oldest first. Opened
// for a date with exactly one session (e.g. a deep link), it forwards to
// that session instead. It is only a step between the calendar and a
// session: it leaves the stack whenever it loses focus.
export default function DayScreen() {
  const { date = "" } = useLocalSearchParams<{ date: string }>();
  const navigation = useNavigation();
  const route = useRoute();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const firstLoadRef = useRef(true);

  // On blur (session opened, tab switch, tracking over the tabs), pop this
  // route by its own key, so going back lands on the calendar. Skipped when
  // it is already gone (Back, replace): an unhandled pop would bubble up.
  useEffect(
    () =>
      navigation.addListener("blur", () => {
        const state = navigation.getState();
        if (!state?.routes.some((r) => r.key === route.key)) return;
        navigation.dispatch({ ...StackActions.pop(), source: route.key, target: state.key });
      }),
    [navigation, route.key],
  );

  const load = useCallback(() => {
    const isFirstLoad = firstLoadRef.current;
    firstLoadRef.current = false;
    let loaded: SessionSummary[] = [];
    attempt("Could not load sessions", () => {
      loaded = getDaySessions(date);
    });
    // Forward only on the first load; later refetches that shrink to one
    // stay here. A push, not a replace: from a deep link, replacing would
    // swap out the whole tabs route, leaving Back no calendar to land on.
    // This screen then pops itself on blur, so it stays out of the back stack.
    if (isFirstLoad && loaded.length === 1) {
      router.push(sessionRoute(loaded[0]));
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
                    ? [`Started at ${formatStartTime(session.startedAt)}`, `Duration ${formatDuration(session.durationSeconds)}`]
                    : [`Started at ${formatStartTime(session.startedAt)}`]
                }
                // Push, not replace: the detail is a root route, so replace
                // would swap out the whole tabs; the blur pop drops this screen.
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
