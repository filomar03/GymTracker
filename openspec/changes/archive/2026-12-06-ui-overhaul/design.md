# Design

## Context

Motivation and scope: see proposal.md. Requirements: see the `app-theming` delta and the modified `app-foundation`, `progress-and-navigation` and `automated-testing` deltas.

Today's styling base (observed):

- `src/constants/theme.ts` has six colours per mode, one `Accent` and a `Spacing` scale; `useTheme()` returns the colours for the current scheme. There are no radius, type-size or component-size tokens.
- Literals outside the theme: `#fff` (primary button, chips, calendar, timer), `#e5484d` (timer ringing, graph red), `#30a46c` (timer finished), `rgba(0,0,0,0.5)` (dialog backdrop), `rgba(127,127,127,.25)` (tab ripple), `#208AEF` (splash). Numeric `borderRadius` (12, 8, 16, 18, circles) and `fontSize` (48, 18, 16, 15, 14, 13, 12) appear in almost every component.
- Navigation uses the native `Stack` header (root layout and the two tab stacks) and `BottomTabBar` with a Resume footer above it. The Resume footer is unchanged by this work.
- Natives in use: `Switch`, `@react-native-community/datetimepicker` (Android: the system date dialog then the time dialog; iOS: a compact inline picker), `@react-native-community/slider` (with a custom pan gesture over it), bare `TextInput`. Dialog, toast, chips, calendar, graphs, carousel and rest timer are already custom.

## Goals / Non-Goals

**Goals:** one theme object owning every visual value; a small set of shared primitives so screens look alike; no change to behaviour, data, navigation structure or gestures.

**Non-Goals:** dark/light palette redesign beyond what the tokens need; new fonts; animations beyond what exists; replacing the slider's gesture layer; any service or schema change.

## Decisions

- **Extend `theme.ts`, keep `useTheme()`.** Add to the existing module rather than a new one: colour roles (`text`, `textSecondary`, `background`, `surface`, `surfaceSelected`, `border`, `accent`, `accentContrast`, `destructive`, `success`, `overlay`, `chartLine`, `chartLineAlt`, dialog button colours as roles that default to `accent`/`destructive`), `Radius` (`sm`, `md`, `pill`), `Type` (`title`, `heading`, `body`, `caption`, each with size, weight, line height) and `Size` (`appBarHeight`, `inputHeight`, `sliderTrack`, `iconButton`, `footerPadding`). Existing colour keys keep their names so call sites change minimally; `Accent` stays as an alias until its users are migrated. Alternative: a context-based theme provider; rejected, since values are static per scheme and `useTheme()` already resolves the scheme.
- **Literals test, not a lint rule.** The meta test scans `src/app` and `src/components` as text (like `layering.test.ts`): raw hex, `rgb(`/`rgba(`/`hsl(`, `borderRadius: <number>` and `fontSize: <number>`. Alternative: an ESLint rule; rejected, since the suite is the gate agents already run and CI already runs it. `src/utils` is not scanned (graph geometry constants there are not styling). Token references such as `Radius.md` pass because they are not numeric literals. The splash overlay's colour moves to a token too.
- **Custom app bar through `header`.** Each navigator (`_layout.tsx`) sets `screenOptions.header` to an `AppBar` that reads the route's `options.title` and `headerRight`, so existing screens keep declaring `title` and actions through `Stack.Screen`/`options`. Back uses the navigator's `back` prop. Alternative: keep the native header and only style it; rejected, since native headers differ per platform and height/title size cannot be set consistently. Alternative: a component inside each screen; rejected, it duplicates navigation wiring.
- **Shared primitives** under `src/components/`, each only presentational: `AppBar`, `IconButton` (symbol, label, hit area, optional tint), `FilledInput` (soft filled `TextInput` wrapper), `Toggle` (replaces `Switch`), `Segmented` (restyles `ChoiceChips` in place, same props and radio roles), `ActionFooter` (sticky bottom bar). `PrimaryButton`, `SummaryCard`, `ExerciseBlock`, `TrackingExercise`, `ExerciseRow` and the rest are restyled using them. Component props and accessibility roles/labels do not change.
- **Sticky footer without covering content.** `ActionFooter` is a sibling below the `ScrollView` in a flex column (not absolutely positioned), so the scroll area ends where the footer begins and the last item is never covered; keyboard handling keeps `keyboardShouldPersistTaps="handled"`. Alternative: absolute footer plus bottom padding; rejected, since padding must be measured and breaks with the keyboard.
- **Home new-plan card.** A `NewPlanCard` rendered after the plan cards in the list (not when there are none, where the existing empty state stays). It calls the same navigation as the removed `CreateButton` and carries the label "Create plan", so label-based tests keep finding it. It is not a `SummaryCard` and has no long-press.
- **Session detail actions.** `Stack.Screen options.headerRight` supplies Edit/Delete icons, or Save/Cancel while editing. The edit state currently lives inside `ReplayView`; it is lifted or exposed through a small callback/context so the app bar and view share it, without changing what Save and Cancel do.
- **Smooth graph lines in the layout util.** Line smoothing is done where paths are built (`seriesPaths` in `src/utils/graph-layout.ts`), with a monotone curve so the line never overshoots the data (a weight curve must not dip below a recorded point). Data points, tooltips, cuts and the dotted "gap" segments keep their positions. Alternative: smooth in the component only; rejected, it would leave the util's unit tests describing a different path than the one drawn.
- **Slider.** Only the track thickness, colours and thumb size come from tokens. The pan-gesture layer, step maths and `sliderValueAt` are untouched; the weight value's alignment is layout only.
- **Own date and time pickers, replacing the native one.** The native Android dialogs take the system's Material look, and the iOS compact picker its own, so neither can match the app. `DateTimeField` keeps its props (`label`, `value`, `onChange`, so `ReplayView` is untouched) but renders the date and the time as two accent-coloured pressables (labels "Started date" / "Started time"); the date opens `DatePickerDialog` and the time `TimePickerDialog`. Both sit in a shared `PickerModal` (a `Modal` with the dialog's surface, backdrop and Cancel/Done buttons, tokens only) rather than going through the global dialog queue, since they need their own content and result. `DatePickerDialog` reuses `MonthYearPicker` and `MonthCalendar`; `MonthCalendar` gains an optional `selected` day, an all-days-tappable mode and a fixed-height mode (empty rows padded to six weeks, so stepping months never resizes the dialog), all defaulting to today's behaviour (only highlighted days tappable) so Progress is unchanged. `TimePickerDialog` has an hour stepper (00-23) and a minute stepper (00-59) built from `StepButton`, each ±1 and wrapping, no typing. Done returns `atLocalDateTime(day, time)` to the minute, so picking a date keeps the time and vice versa; the instant handling (`pickedInstant`, `dateProblem`) is unchanged. Alternatives: Material 3 `design` of the native picker, rejected (still system-themed); another package, rejected (own look, another native dependency, `AGENTS.md` prefers none). The package, its `app.json` plugin entry and `test/mocks/datetimepicker.tsx` are removed.
- **Wording.** `formatMinutes` drops its "≈" prefix and returns "N min" (the same text as `formatDuration`); the home card appends " estimated duration", so the suffix lives in one place. The day card builds "Started at …" and "Duration …" the same way.
- **Docs.** `SPEC-LLM-v2.md` wording is updated for R-HOME-1/2 (no "+", new-plan card, estimated duration wording), R-DAY-2 (labels) and the session header/app-bar actions; no rule ids change meaning otherwise.

## Phases (order of work)

1. **Theme and primitives:** extend `theme.ts`; migrate every literal; add the primitives; add the meta test.
2. **App bar:** `AppBar` on the root stack and both tab stacks; shared heading size; remove `CreateButton`.
3. **Screens:** home (new-plan card, wording), progress, day, session detail (+ graphs), the date and time pickers, plan view, create/edit (footer, title input, exercise card), tracking (footer, card, icon buttons, slider).

## Tests expected to touch (fixing them is outside this change)

The user chose to fix test failures afterwards. Expected breakage by phase, so surprises stand out:

- **Phase 1:** `__tests__/components/rest-timer.test.tsx` (hard-coded `#e5484d`/`#30a46c` become tokens), `month-calendar.test.tsx`, `date-time-field.test.tsx`, `graphs-view`/`progress-graph` tests that assert colours; `Accent` imports keep working through the alias.
- **Phase 2:** screens that press "Create plan" (`home.test.tsx`, `navigation.test.tsx`) keep passing only if the new-plan card keeps that label; header-title assertions in `navigation.test.tsx` may need the custom bar's structure.
- **Phase 3:** `home.test.tsx` and `day.test.tsx` (wording "≈", labels), `session-detail.test.tsx` (blue title assertion, Edit/Delete now in the app bar), `tracking-timers.test.tsx` and `tracking-values.test.tsx` and `rest-timer`/`tracking-set-row`/`tracking-exercise` component tests (icon buttons: label lookups survive, text lookups such as "Skip"/"Clear" do not), `graphs-view.test.tsx` (Switch role becomes `Toggle`), `plan-form`/`edit`/`create` screen tests (footer position), `exercise-block` view tests (prescription wording), and `__tests__/utils/graph-layout` tests (curve paths).
- **Date and time pickers:** the `date-time-field` tests (C-DF), the Replay date tests (C-R07 to C-R10) and the session-detail date-edit flows (UI-SD12 to UI-SD19) drive the system picker through its mock and break; they are rewritten against the new pickers in the separate fixing pass, and the `datetimepicker` mock goes. The new pickers' own tests are owed within their task group.
- Label-based tests survive when accessibility labels and roles are kept; that constraint is part of the design.

## Risks / Trade-offs

- [Custom `header` loses native niceties (iOS large-title collapse, system back swipe still works through the navigator)] → keep navigator-provided back; verify gestures on both platforms on a device or emulator.
- [Many tests fail after the restyle] → accepted for now by the user; the list above bounds the work, and keeping labels/roles stable keeps most passing.
- [Hour or minute stepping rolls over wrongly (e.g. 23:59)] → a unit test pins the wrap rules; a day is never changed by the time picker.
- [Lifting Replay edit state to the app bar could change behaviour] → keep Save/Cancel logic where it is and only expose triggers; behaviour scenarios in the existing spec still apply.
- [Smoothed curves misrepresent data] → monotone interpolation, same point positions and tooltips.
- [Meta test false positives (e.g. a number in a comment or unrelated prop named `fontSize`)] → match only style-property patterns and allow an explicit, reviewed allowlist in the test file.
- [One big change] → phases above are independently shippable; the user may stop after any phase.

## Open Questions

- Exact token values (app bar height, heading size, radii, palette tweaks) are chosen at the start of phase 1 and reviewed on a device; they do not change the specs or the task breakdown.
