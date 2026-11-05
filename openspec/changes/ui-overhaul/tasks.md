# Tasks

Existing tests broken by the restyle are fixed in a later, separate pass (see design.md, "Tests expected to touch"); tasks below add only the new tests and docs their own work owes, and verify with `npx tsc --noEmit`, `npm run lint` and the named test.

## 1. Theme and primitives

- [x] 1.1 Extend `src/constants/theme.ts` with colour roles (surface, border, accentContrast, success, overlay, chart lines, dialog button colours), `Radius`, `Type` and `Size` tokens, keeping `useTheme()` and the `Accent` alias; verify `npx tsc --noEmit` passes and both colour schemes define every role.
- [x] 1.2 Replace every colour, radius and font-size literal under `src/app` and `src/components` (including `splash-overlay`, `dialog`, `rest-timer`, `progress-graph`, `choice-chips`, `primary-button`, `month-calendar`, `tab-bar-button`) with tokens; verify with `grep` for hex/`rgb(`/numeric `borderRadius`/`fontSize` returning nothing in those folders.
- [x] 1.3 Add `__tests__/meta/theme-literals.test.ts` (modelled on `layering.test.ts`, with a small reviewed allowlist) and its entry in `guidelines/test catalog`; verify it fails when a literal is temporarily added and passes on the tree.
- [x] 1.4 Add the shared primitives `IconButton`, `FilledInput`, `Toggle`, `Segmented` (restyling `ChoiceChips` with the same props and radio roles) and `ActionFooter`, using only tokens; verify with a render test per primitive (labels, roles and disabled state) and that the meta test still passes.

## 2. App bar

- [x] 2.1 Add `AppBar` (taller, large bold left-aligned title, back from the navigator, icon actions from `headerRight`) and wire it as `header` in the root, Workouts and Progress layouts; verify every screen shows it and back, tabs and deep links still navigate (existing navigation tests' flows, run by hand on the emulator).
- [x] 2.2 Introduce the shared in-content heading size and apply it to plan view, tracking and session detail; remove the 48 px `title` type; verify no 48 px size remains in the theme and the three screens use the same token.
- [x] 2.3 Remove `CreateButton` from the Workouts app bar; verify the Workouts app bar shows only its title.

## 3. Home, Progress and Day

- [x] 3.1 Add `NewPlanCard` (empty card, centred plus, label "Create plan", tap opens creation, long-press does nothing) after the plan cards on home, hidden in the empty state; verify with a screen test for tap, long-press and position.
- [x] 3.2 Change `formatMinutes` to drop "≈" and have home cards read "N min estimated duration"; update `guidelines/SPEC-LLM-v2.md` R-HOME-1/R-HOME-2 and verify the new wording in a home test.
- [x] 3.3 Give Progress the same app bar and tokens; verify the calendar, month/year steppers and highlights are unchanged by hand.
- [x] 3.4 Show "Started at HH:MM" and "Duration N min" on day cards; update R-DAY-2 in `guidelines/SPEC-LLM-v2.md`; verify with a day-screen test.

## 4. Session detail and graphs

- [x] 4.1 Make the session title accent-coloured (tappable) with more space above the date/time/duration line; verify the title is accent-coloured and still opens the plan.
- [x] 4.2 Move Edit/Delete into the app bar as icon actions, swapping to Save/Cancel while editing, by exposing the Replay edit state to the screen; update the session header rules in `guidelines/SPEC-LLM-v2.md`; verify with a screen test that Edit, Save, Cancel and Delete keep their labels and behaviour.
- [x] 4.3 Restyle Replay edit mode: `FilledInput` fields without borders, accent-coloured Started/Ended date and time values; verify with a screen test that they render in the accent colour (opening the pickers is group 5).
- [x] 4.4 Replace `Switch` with `Toggle` in Graphs controls and restyle Period and Minimum cut with `Segmented`; verify the toggle and options behave as before (existing graphs tests' flows).
- [x] 4.5 Smooth the graph lines in `src/utils/graph-layout.ts` (monotone curve, same point positions); verify with a unit test that points, tooltips and cuts keep their positions and the path never overshoots a data point.

## 5. Date and time pickers

- [x] 5.1 Give `MonthCalendar` an optional `selected` day and an all-days-tappable mode, with the Progress behaviour unchanged by default; verify with a component test that a selected day is an accent circle, every day is tappable in that mode, and the existing highlight-only behaviour holds without the props.
- [x] 5.2 Add `PickerModal` (dialog-style modal: surface, backdrop, Cancel and Done) and `DatePickerDialog` (month/year stepper over the month grid, picked day an accent circle); verify with component tests that Done reports the picked day, Cancel and the backdrop report nothing, and the month and year steppers move the grid.
- [x] 5.3 Add `TimePickerDialog` with hour (00-23) and minute (00-59) steppers built from `StepButton`, each ±1 and wrapping, no typing; verify with tests for the wrap rules (23:59, 00:00) and for Done and Cancel.
- [x] 5.4 Rebuild `DateTimeField` (same props) to show the date and the time as two accent-coloured pressables labelled "<label> date" and "<label> time" that open the date and time pickers, keeping the other half of the value on each pick; remove `@react-native-community/datetimepicker` from `package.json`, the `app.json` plugins and `test/mocks/datetimepicker.tsx`; verify with new `DateTimeField` tests (tap date, tap time, dismiss changes nothing, future allowed) and that `npx tsc --noEmit` and `npm run lint` pass with the package gone.
- [x] 5.5 Update `guidelines/SPEC-LLM-v2.md` R-SESS-2 ("changed only through a date picker (tap the date) or a time picker (tap the time), no typing") and add the new tests to `guidelines/test catalog`; verify each new test title starts with its catalogue id.

## 6. Plan view, Create and Edit

- [x] 6.1 Plan view: shared heading size and prescription text "N sets · N reps · rest N s"; update the matching rule wording in `guidelines/SPEC-LLM-v2.md`; verify with a view-screen test.
- [x] 6.2 Use `ActionFooter` for Save on Create and Edit, with the scroll area ending above it; verify the Save action is visible without scrolling and the last exercise is fully visible when scrolled to the end.
- [x] 6.3 Restyle the plan-name input to the shared heading size and `FilledInput`, and the exercise card (aligned delete icon, borderless filled inputs); verify the drag-to-reorder still works by hand and the labels "Drag to reorder" and "Delete exercise" are unchanged.

## 7. Tracking

- [x] 7.1 Use `ActionFooter` for Complete workout on the tracking screen; verify it stays visible and the last block is fully visible above it.
- [x] 7.2 Restyle the tracking card: shared heading size, taller slider track and thumb from tokens (gesture and step logic untouched), aligned weight value, borderless feedback field; verify the slider drag and typed weight work as before by hand.
- [x] 7.3 Replace Clear feedback, Skip rest and Start rest with icon buttons (double right chevron, timer icon; Stop stays as is), keeping their accessibility labels; verify with the rest-timer and tracking-exercise component tests' label lookups.

## 8. Integration

- [x] 8.1 Walk every screen on the emulator in light and dark mode, including the date and time pickers in Replay edit, and confirm the app bar, heading sizes, filled inputs and footers match across screens; run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report the test failures left for the separate fixing pass.
