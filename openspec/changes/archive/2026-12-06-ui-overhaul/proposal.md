# Proposal

## Why

The app looks like a default React Native app: the native stack header, flat grey cards, bare inputs, a stock Switch, oversized 48 px titles and a mix of button styles. Colours, radii and font sizes are scattered across components as literals, so the look cannot be changed in one place and drifts screen to screen. The product behaviour is settled; the interface should now feel modern, clean and consistent.

## What Changes

- **Theme as the single source of visual values.** Every colour (including dialog buttons, graph lines, switch/slider tracks, text on accent, success, borders), a radius scale, a type scale (title, heading, body, caption) and component sizes (app bar height, input height, slider height) live in the theme object in `src/constants/theme.ts`. Components contain no colour, radius or font-size literals.
- **Meta test** that fails when `src/app` or `src/components` contain a raw hex/rgb colour, a numeric radius or a numeric font size outside the theme file.
- **One custom app bar** on every screen: taller, with a larger bold title and icon actions on the right, replacing the native stack header while keeping Expo Router navigation. In-content titles shrink from 48 px to one shared heading size, consistent on plan view, tracking and session detail.
- **Home and Progress:** the "+" header action is removed; a last-sorted empty "new plan" card with a centred plus opens plan creation (long-press does nothing). Plan cards read "N min estimated duration" instead of "≈ N min". Progress gets the same app bar. The Resume footer is unchanged.
- **Day screen:** session cards are labelled "Started at 14:32" and "Duration 45 min".
- **Session detail:** accent-coloured tappable title with more space above the date line; Edit and Delete become icon buttons in the app bar (Save and Cancel icons while editing); edit mode uses soft borderless filled inputs and accent-coloured Started/Ended values; the Graphs tab gets a custom include toggle, segmented-control Period/Minimum cut choices and smoothed graph lines.
- **Create, Edit and Tracking:** Save / Complete workout become a sticky footer that stays on screen without covering content; the plan-name input on Create/Edit uses the shared heading size; the exercise card's delete icon is re-aligned and its inputs are borderless filled fields.
- **Tracking card:** taller slider track (gesture mechanics unchanged), aligned weight value, borderless feedback field, and icon buttons for Clear feedback, Skip rest (double right chevron) and Start rest (timer icon), with their accessibility labels unchanged. Text that carries meaning stays text (e.g. "3 sets · 8 reps · rest 60 s" instead of "3 × 8").
- **Own date and time pickers:** in the session Replay edit, the Started and Ended fields show the date and the time as two accent-coloured tappable values; tapping the date opens an in-app date picker (month/year stepper and month grid) and tapping the time opens an in-app time picker (hour and minute steppers), both modals in the dialog style, identical on both platforms. They replace the system dialogs.
- **No behaviour change:** services, data, navigation structure, timers, gestures and the slider component stay; the picked values, validation and saving of a session's dates are unchanged.

## Capabilities

### New Capabilities

- `app-theming`: the theme object as the only home of visual values, the shared app bar and title scale, icon actions, the sticky action footer, and the rule that components use no visual literals.

### Modified Capabilities

- `app-foundation`: "Home screen lists active plans" — estimated duration wording, the new-plan card replacing the "+" app-bar action.
- `progress-and-navigation`: "Day screen session list" (labelled start time and duration), "Session detail tabs" (accent-coloured title, Edit/Delete icon actions in the app bar) and "Editing a session in Replay" (date picked by tapping the date, time by tapping the time).
- `automated-testing`: adds the theme-literals meta test.

## Impact

- `src/constants/theme.ts` (tokens), new shared components (app bar, icon button, filled input, segmented control, toggle, sticky footer) under `src/components/`, and every screen and component that styles itself.
- `src/app/**/_layout.tsx` (custom `header`), `src/utils/date.ts` (`formatMinutes` wording).
- `guidelines/SPEC-LLM-v2.md`: wording only (R-HOME-1/2, R-DAY-2, session header, app-bar actions); `guidelines/db_schema` untouched; test catalogue entry for the new meta test.
- Dependencies: none added (`expo-symbols` stays); `@react-native-community/datetimepicker` is removed from `package.json` and from the `app.json` plugins, with its Jest mock (`test/mocks/datetimepicker.tsx`).
- Tests: many label/style/wording assertions will fail after the restyle; fixing them is deliberately outside this change (listed per phase in design.md).
