# Tasks

## 1. Dialog component

- [x] 1.1 Create `src/components/dialog.tsx` with the dialog store, `showDialog(title, message?, buttons?)` (Alert-compatible), FIFO queue, and `DialogHost` using a transparent fade `Modal`
- [x] 1.2 Style per design (theme colors, radius 12, Spacing, destructive/cancel buttons, light/dark) and add accessibility roles/labels
- [x] 1.3 Implement backdrop-press and `onRequestClose` dismissal that runs the cancel button's `onPress` when present
- [x] 1.4 Mount `<DialogHost />` in `src/app/_layout.tsx` inside `ThemeProvider`

## 2. Replace Alert.alert

- [x] 2.1 Swap to `showDialog` in `src/app/(tabs)/workouts/index.tsx` (including chained delete/discard dialogs)
- [x] 2.2 Swap in `src/app/(tabs)/progress/index.tsx` and `src/app/(tabs)/progress/day/[date].tsx`
- [x] 2.3 Swap in `src/app/progress/session/[sessionId].tsx`, `src/app/workouts/view/[programId].tsx`, `src/app/workouts/tracking/[programId].tsx`
- [x] 2.4 Swap in `src/components/plan-form.tsx` and `src/components/replay-view.tsx`
- [x] 2.5 Confirm no `Alert` import from `react-native` remains in `src/`

## 3. Docs and verification

- [x] 3.1 Update `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md` where alerts/confirm dialogs are described (mention themed, tap-outside-to-dismiss)
- [x] 3.2 Run `npx tsc --noEmit` and `npx expo lint`
- [x] 3.3 Manually check on device/emulator: tap outside closes (confirmation, menu, error), tap inside doesn't, chained dialogs, dark mode, startup in-progress popup
