import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { showDialog } from "@/components/dialog";
import { MonthCalendar } from "@/components/month-calendar";
import { MonthYearPicker } from "@/components/month-year-picker";
import { Spacing } from "@/constants/theme";
import { getDaySessions, getSessionDays } from "@/services/tracking";

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** The local current year, month (1-12), and date as `YYYY-MM-DD`. */
function currentDay() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return { year, month, date: `${year}-${pad2(month)}-${pad2(now.getDate())}` };
}

// Progress tab — calendar screen. A month/year picker over a month grid;
// days with at least one session are highlighted and open either that
// session (exactly one) or the day screen (two or more).
export default function ProgressIndex() {
  const [shown, setShown] = useState(() => {
    const { year, month } = currentDay();
    return { year, month };
  });
  const [sessionDays, setSessionDays] = useState<Set<string>>(new Set());
  const today = currentDay();

  // Refetch on focus and whenever the shown month changes: sessions
  // completed or discarded elsewhere must show on return.
  useFocusEffect(
    useCallback(() => {
      try {
        setSessionDays(new Set(getSessionDays(shown.year, shown.month)));
      } catch (err) {
        showDialog("Could not load sessions", errorMessage(err));
      }
    }, [shown.year, shown.month]),
  );

  // Decide at tap time so going back from a single session returns here,
  // not to an auto-forwarding day screen.
  const openDay = useCallback((date: string) => {
    try {
      const sessions = getDaySessions(date);
      if (sessions.length === 1) {
        router.push({
          pathname: "/progress/session/[sessionId]",
          params: { sessionId: String(sessions[0].id), startedAt: sessions[0].startedAt },
        });
      } else {
        router.push(`/progress/day/${date}`);
      }
    } catch (err) {
      showDialog("Could not open day", errorMessage(err));
    }
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <MonthYearPicker
        year={shown.year}
        month={shown.month}
        onChange={(year, month) => setShown({ year, month })}
        onToday={() => setShown({ year: today.year, month: today.month })}
        isCurrent={shown.year === today.year && shown.month === today.month}
      />
      <MonthCalendar
        year={shown.year}
        month={shown.month}
        highlighted={sessionDays}
        today={today.date}
        onDayPress={openDay}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
  },
});
