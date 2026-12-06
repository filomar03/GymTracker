import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { attempt } from "@/components/dialog";
import { MonthCalendar } from "@/components/month-calendar";
import { MonthYearPicker } from "@/components/month-year-picker";
import { Spacing } from "@/constants/theme";
import { useInProgressSessionChange } from "@/hooks/use-in-progress-session";
import { getCalendarDays, getDaySessions } from "@/services/tracking";
import { planColor } from "@/utils/plan-color";
import { dateKey } from "@/utils/date";
import { sessionRoute } from "@/utils/routes";

/** The local current year, month (1-12), and date as `YYYY-MM-DD`. */
function currentDay() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return { year, month, date: dateKey(year, month, now.getDate()) };
}

// Progress tab — calendar screen. A month/year picker over a month grid;
// days with at least one session are highlighted (a single-session day in
// its plan chain's colour, R-PLAN-COLOR) and open either that session
// (exactly one) or the day screen (two or more).
export default function ProgressIndex() {
  const [shown, setShown] = useState(() => {
    const { year, month } = currentDay();
    return { year, month };
  });
  const [days, setDays] = useState<{ highlighted: Set<string>; colors: Map<string, string> }>(() => ({
    highlighted: new Set(),
    colors: new Map(),
  }));
  const today = currentDay();

  // Refetch on focus and whenever the shown month changes: sessions
  // completed or discarded elsewhere must show on return.
  const refreshDays = useCallback(() => {
    attempt("Could not load sessions", () => {
      const calendar = getCalendarDays(shown.year, shown.month);
      setDays({
        highlighted: new Set(calendar.map((day) => day.date)),
        colors: new Map(
          calendar.flatMap((day) => (day.colorSlot === undefined ? [] : [[day.date, planColor(day.colorSlot)] as const])),
        ),
      });
    });
  }, [shown.year, shown.month]);
  useFocusEffect(refreshDays);

  // After the Resume card's hold dialog completes or discards the session,
  // a completed session's day gets highlighted.
  useInProgressSessionChange(refreshDays);

  // Decide at tap time so going back from a single session returns here,
  // not to an auto-forwarding day screen.
  const openDay = (date: string) =>
    attempt("Could not open day", () => {
      const sessions = getDaySessions(date);
      router.push(sessions.length === 1 ? sessionRoute(sessions[0]) : `/progress/day/${date}`);
    });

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
        highlighted={days.highlighted}
        dayColors={days.colors}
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
