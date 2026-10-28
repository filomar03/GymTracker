# Tasks

## 1. Progress stack

- [x] 1.1 Add `src/app/(tabs)/progress/_layout.tsx`: an expo-router `Stack` with `index` titled "Progress" and `day/[date]`; set `headerShown: false` on the Progress `Tabs.Screen` in `src/app/(tabs)/_layout.tsx`. Verify: `npx tsc --noEmit` passes; on a dev build the Progress tab shows one app bar titled "Progress" and the tab bar shows only Workouts and Progress.

## 2. Components

- [x] 2.1 Add `src/components/month-year-picker.tsx` (props `year`, `month`, `onChange(year, month)`, `onToday`, `isCurrent`): ‹ month › stepper wrapping across years, ‹ year › stepper keeping the month, localized month name, and a "Today" button disabled when `isCurrent`; icons/labels with `accessibilityLabel`s. Verify: `npx tsc --noEmit` passes; no service imports.
- [x] 2.2 Add `src/components/month-calendar.tsx` (props `year`, `month`, `highlighted: Set<string>`, `today`, `onDayPress(date)`): localized Mon–Sun header, Monday-first 7-column grid with empty cells outside the month, highlighted days as filled `#3c87f7` pressable circles, today as a ring, other days plain and not pressable. Verify: `npx tsc --noEmit` passes; no service imports; a month starting on Sunday (e.g. March 2026) puts day 1 in the last column.
- [x] 2.3 Add `src/components/session-card.tsx` (props `workoutTitle`, `startedAt`, `durationSeconds?`, `onPress`): title, localized start time, "≈ N min" or "In progress", styled like `PlanCard`. Verify: `npx tsc --noEmit` passes; no service imports.

## 3. Screens

- [x] 3.1 Replace `src/app/(tabs)/progress/index.tsx`: `{ year, month }` state defaulting to the local current month, `getSessionDays` refetched on focus and on change, `MonthYearPicker` + `MonthCalendar`; on a highlighted day call `getDaySessions` and push `/progress/session/${id}` for exactly one session, else `/progress/day/${date}`; service errors via `Alert.alert`. Verify: on a dev build the tab opens on the current month with today marked and session days highlighted; month and year steppers and "Today" work (December → January of the next year); completing a session elsewhere highlights its day on return; a one-session day opens the session placeholder and back returns to the calendar; a multi-session day opens the day screen.
- [x] 3.2 Replace `src/app/(tabs)/progress/day/[date].tsx`: header title from the localized date via `Stack.Screen` options; `getDaySessions` on focus; on the first load `router.replace` to the session when there is exactly one; "No sessions on this day" when there are none; otherwise `SessionCard`s that push `/progress/session/${id}`; errors via `Alert.alert`. Verify: on a dev build a two-session day lists both oldest first with title, time, and duration, an in-progress session shows "In progress", tapping a card opens its session, and opening `/progress/day/2000-01-01` shows the empty message.

## 4. Integration checks

- [x] 4.1 Run `npx tsc --noEmit` and `npx expo lint`. Verify: both pass.
- [x] 4.2 Manual pass on a dev build: navigate months and years both ways, return with "Today", open single- and multi-session days, go back at each step, and check dark mode.
