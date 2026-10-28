# Design

## Context

All dialogs are `Alert.alert(title, message?, buttons?)` calls (~25 sites), including chained ones in `workouts/index.tsx`. Theme comes from `useTheme()` / `Colors`, `Spacing`; cards use `borderRadius: 12`. There is no existing modal component. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Drop-in replacement for `Alert.alert` so call sites change only by import.
- Tap-outside / back-to-dismiss, themed look, no new dependencies.

**Non-Goals:**
- Text-input prompts, bottom sheets, animations beyond a simple fade.
- Redesigning dialog copy or flows.

## Decisions

- **Imperative API + single host.** `showDialog(title, message?, buttons?)` in `src/components/dialog.tsx` has the same signature and `{text, style, onPress}` button shape as `Alert.alert`. A `<DialogHost />` mounted once in `src/app/_layout.tsx` (inside `ThemeProvider`) subscribes to a module-level store. Alternative (a `useDialog` hook/context) was rejected: many call sites live in callbacks and `catch` blocks outside render, and the imperative form keeps the diff to an import swap.
- **React Native `Modal`** (`transparent`, `animationType="fade"`, `onRequestClose`) — covers Android back and sits above navigation screens without extra deps. The backdrop is a full-screen `Pressable` (accessibility-labelled "Dismiss") behind the surface; the surface is a sibling `View` so taps inside don't bubble to it.
- **Dismiss = cancel.** Backdrop/back calls the `style: "cancel"` button's `onPress` if present, then closes; otherwise just closes.
- **Chaining.** A button press first closes the current dialog, then runs its `onPress`; if that calls `showDialog`, the host replaces state with the new dialog. Calls made while one is open are queued FIFO so error alerts are not lost. To avoid the iOS issue of presenting a Modal while another is dismissing, the host keeps one `Modal` mounted and swaps its content rather than unmounting between dialogs.
- **Styling.** Surface: `backgroundElement`, radius 12, padding `Spacing.three`, max width ~320 centered; title 18/600 and message 14 `textSecondary` (matching plan-card); buttons stacked full-width rows separated by hairlines using `backgroundSelected` (side-by-side when exactly two short buttons). Destructive text in red; cancel text in regular weight. Backdrop `rgba(0,0,0,0.5)`.

## Risks / Trade-offs

- Loses native alert look/accessibility affordances → mitigate with `accessibilityRole="alert"` on the surface and button roles.
- Module-level store is global state → acceptable for a single host; documented in the file header.
- Dialog shown before the host mounts (e.g. startup in-progress popup) → store holds it and the host renders it on mount.
