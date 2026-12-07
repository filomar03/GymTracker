import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Accent, OnAccent, OnPlanColor, Radius, Size, Spacing, Type } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { dateKey } from "@/utils/date";

export interface MonthCalendarProps {
  year: number;
  /** Calendar month, 1-12. */
  month: number;
  /** Days (`YYYY-MM-DD`) to highlight; only these are pressable. */
  highlighted: Set<string>;
  /** Today's date as `YYYY-MM-DD`; marked with a ring. */
  today: string;
  /** Fill colours of highlighted days (`YYYY-MM-DD` → colour); a day missing here is filled with Accent. */
  dayColors?: Map<string, string>;
  /** A picked day (`YYYY-MM-DD`), drawn like a highlighted one. */
  selected?: string;
  /** Makes every day pressable, not only the highlighted ones (for picking a date). */
  allDaysPressable?: boolean;
  /** Always take the room of six weeks, so months with fewer rows do not change the height. */
  fixedHeight?: boolean;
  onDayPress: (date: string) => void;
}

const CIRCLE_SIZE = Size.calendarDay;
/** The most rows a month can need. */
const MAX_WEEKS = 6;

// Short localized weekday names, Monday first (1 Jan 2024 was a Monday).
function weekdayNames(): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: "short" }),
  );
}

/**
 * Weeks of the month as rows of 7 cells; `null` cells fall outside it. With
 * `minWeeks`, empty rows are added at the end up to that many weeks.
 */
export function monthGrid(year: number, month: number, minWeeks = 0): (number | null)[][] {
  // getDay() is Sunday-first (0 = Sunday); shift so Monday is column 0.
  const leading = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(leading).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  while (weeks.length < minWeeks) weeks.push(Array<null>(7).fill(null));
  return weeks;
}

/**
 * Presentational month grid, weeks starting on Monday. Days in `highlighted`
 * are filled circles (their `dayColors` entry, else Accent) and call `onDayPress`; today is ringed; all other
 * days are plain and inert. Holds no state.
 */
export function MonthCalendar({
  year,
  month,
  highlighted,
  dayColors,
  today,
  selected,
  allDaysPressable = false,
  fixedHeight = false,
  onDayPress,
}: MonthCalendarProps) {
  const theme = useTheme();
  const weeks = monthGrid(year, month, fixedHeight ? MAX_WEEKS : 0);

  return (
    <View style={styles.calendar}>
      <View style={styles.week}>
        {weekdayNames().map((name) => (
          <View key={name} style={styles.cell}>
            <ThemedText themeColor="textSecondary" style={styles.weekday}>
              {name}
            </ThemedText>
          </View>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={[styles.week, week.every((day) => day === null) && styles.emptyWeek]}>
          {week.map((day, d) => {
            if (day === null) return <View key={d} style={styles.cell} />;
            const date = dateKey(year, month, day);
            const isHighlighted = highlighted.has(date) || date === selected;
            // A plan colour is light: its day number is dark, Accent's white.
            const planColored = isHighlighted && dayColors?.has(date);
            const isToday = date === today;
            const circle = (
              <View
                style={[
                  styles.circle,
                  isHighlighted && styles.highlighted,
                  planColored && { backgroundColor: dayColors?.get(date) },
                  // The ring contrasts with the fill when today is highlighted.
                  isToday && { borderColor: isHighlighted ? theme.text : Accent },
                ]}
              >
                <ThemedText style={[styles.dayLabel, isHighlighted && styles.highlightedLabel, planColored && styles.planColoredLabel]}>
                  {day}
                </ThemedText>
              </View>
            );
            return (
              <View key={d} style={styles.cell}>
                {isHighlighted || allDaysPressable ? (
                  <Pressable
                    onPress={() => onDayPress(date)}
                    accessibilityRole="button"
                    accessibilityLabel={new Date(year, month - 1, day).toLocaleDateString(
                      undefined,
                      { weekday: "long", day: "numeric", month: "long" },
                    )}
                  >
                    {circle}
                  </Pressable>
                ) : (
                  circle
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: {
    gap: Spacing.two,
  },
  week: {
    flexDirection: "row",
  },
  // A padding row has no day to give it a height.
  emptyWeek: {
    height: CIRCLE_SIZE,
  },
  cell: {
    width: `${100 / 7}%`,
    alignItems: "center",
  },
  weekday: {
    ...Type.small,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: Radius.pill,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  highlighted: {
    backgroundColor: Accent,
  },
  dayLabel: {
    ...Type.bodySmall,
    lineHeight: 20,
  },
  highlightedLabel: {
    color: OnAccent,
    fontWeight: "600",
  },
  planColoredLabel: {
    color: OnPlanColor,
  },
});
