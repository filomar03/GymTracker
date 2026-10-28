# Proposal

## Why

Every dialog in the app is a native `Alert.alert`, so each one looks like the OS (not like the rest of the UI) and — on iOS — cannot be dismissed by tapping outside it. Users expect tap-outside-to-close and a dialog that matches the app's cards, colors and light/dark theme.

## What Changes

- Add an in-app themed dialog (title, message, buttons) rendered in a modal overlay with a dimmed backdrop, styled with the existing theme colors, 12px-radius surfaces and spacing scale.
- Tapping the backdrop (or the Android back button) closes the dialog, with the same outcome as its cancel button (or no action when it has none).
- Replace every `Alert.alert` call (workouts home, progress, day list, session view, tracking, plan view, plan form, replay view) with the new dialog; keep call sites' titles, messages and button behavior unchanged.
- Support chained dialogs (e.g. "Delete" in the context menu opening a confirmation).
- Update `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md` where they describe alerts.

## Capabilities

### New Capabilities
- `app-dialogs`: appearance and dismissal behavior of all in-app dialogs (alerts, confirmations, action menus).

### Modified Capabilities
<!-- None: existing specs only say "confirm"/"context menu"; their behavior is unchanged. -->

## Impact

- New: `src/components/dialog.tsx` (host + imperative `showDialog`), mounted in `src/app/_layout.tsx`.
- Edited call sites: `src/app/(tabs)/workouts/index.tsx`, `src/app/(tabs)/progress/index.tsx`, `src/app/(tabs)/progress/day/[date].tsx`, `src/app/progress/session/[sessionId].tsx`, `src/app/workouts/tracking/[programId].tsx`, `src/app/workouts/view/[programId].tsx`, `src/components/plan-form.tsx`, `src/components/replay-view.tsx`.
- No new dependencies (uses React Native `Modal`).

## Assumptions

- Backdrop/back dismissal on a dialog with a cancel-style button invokes that button's `onPress`; on one without (e.g. error alerts with a single OK), it just closes.
