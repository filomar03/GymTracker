import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface MonthCalendarProps {
  year: number;
  /** Calendar month, 1-12. */
  month: number;
  /** Days (`YYYY-MM-DD`) to highlight; only these are pressable. */
  highlighted: Set<string>;
  /** Today's date as `YYYY-MM-DD`; marked with a ring. */
  today: string;
  onDayPress: (date: string) => void;
}

const ACCENT = "#3c87f7";
const CIRCLE_SIZE = 36;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

// Short localized weekday names, Monday first (1 Jan 2024 was a Monday).
function weekdayNames(): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: "short" }),
  );
}

/** Weeks of the month as rows of 7 cells; `null` cells fall outside it. */
function monthGrid(year: number, month: number): (number | null)[][] {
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
  return weeks;
}

/**
 * Presentational month grid, weeks starting on Monday. Days in `highlighted`
 * are filled accent circles and call `onDayPress`; today is ringed; all other
 * days are plain and inert. Holds no state.
 */
export function MonthCalendar({ year, month, highlighted, today, onDayPress }: MonthCalendarProps) {
  const theme = useTheme();
  const weeks = monthGrid(year, month);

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
        <View key={w} style={styles.week}>
          {week.map((day, d) => {
            if (day === null) return <View key={d} style={styles.cell} />;
            const date = `${year}-${pad2(month)}-${pad2(day)}`;
            const isHighlighted = highlighted.has(date);
            const isToday = date === today;
            const circle = (
              <View
                style={[
                  styles.circle,
                  isHighlighted && styles.highlighted,
                  // The ring contrasts with the fill when today is highlighted.
                  isToday && { borderColor: isHighlighted ? theme.text : ACCENT },
                ]}
              >
                <ThemedText style={[styles.dayLabel, isHighlighted && styles.highlightedLabel]}>
                  {day}
                </ThemedText>
              </View>
            );
            return (
              <View key={d} style={styles.cell}>
                {isHighlighted ? (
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
  cell: {
    width: `${100 / 7}%`,
    alignItems: "center",
  },
  weekday: {
    fontSize: 13,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  highlighted: {
    backgroundColor: ACCENT,
  },
  dayLabel: {
    fontSize: 15,
    lineHeight: 20,
  },
  highlightedLabel: {
    color: "#fff",
    fontWeight: "600",
  },
});
