# Design

## Context

- `progress/session/[sessionId]` is a screen on the **root** stack, pushed over `(tabs)`. The Progress tab has its own stack with `index` (the calendar) and `day/[date]`. So the back stack is either `(tabs)[progress: index] → session` or `(tabs)[progress: index, day/[date]] → session`.
- Edit lives in `ReplayView`'s actions row (`src/components/replay-view.tsx`): a filled `PrimaryButton` when read-only, or a Cancel text action plus Save when editing.
- The day screen already deletes with `showConfirm(..., true)` plus `attempt(..., deleteSession)` (R-DAY-3). `attempt` returns whether the action succeeded.
- After a plain `router.back()`, the day screen would not forward to a remaining single session, because it only forwards on its first load (`firstLoadRef`). It would show one card. The user still wants the calendar, which is what this change specifies.
- `expo-router` ~58, with `typedRoutes` on.

## Goals / Non-Goals

**Goals:**
- One Delete action on the session detail screen, which lands on the Progress calendar from either entry path.

**Non-Goals:**
- Changing the day screen's long-press delete, or adding Delete to the Graphs tab.
- Deleting in-progress sessions. They have no detail screen (R-PROG-2), and Discard covers them.

## Decisions

- **The screen owns the action, and `ReplayView` only renders it.** `ReplayView` gets an `onDelete: () => void` prop. When it is not editing, it renders a `Pressable` "Delete" text in `theme.destructive` before the Edit button. The session screen builds the confirmation and runs the delete, matching how the day screen owns `confirmDelete`. This keeps service calls and navigation out of the component (R-LAYER-1).
- **Same confirmation as the day screen**: `showConfirm("Delete this session?", \`"${replay.workoutTitle}" and its recorded data will be removed.\`, "Delete", onConfirm, true)`.
- **Navigate only after a successful delete**: `if (attempt("Could not delete session", () => deleteSession(id))) router.dismissTo("/progress")`. On failure the error dialog shows and the screen stays.
- **`router.dismissTo("/progress")` to reach the calendar.** The SDK 58 docs say it "dismisses screens until the provided href is reached". Expo Router resolves `/progress` to the nested target `(tabs) → progress → index` and dispatches `POP_TO` on the root stack. That pops the session screen back to `(tabs)` and attaches the resolved nested state, which for `/progress` contains only `index`. The calendar screen stays mounted, so it keeps the month the user was viewing, and its `useFocusEffect(refreshDays)` refetches the highlighted days.
  - Rejected: `router.back()`. It returns to the day screen when the session was opened from there.
  - Rejected: `router.dismissAll()`. It acts on the closest stack only (the root), so a day screen underneath would survive.
  - Rejected: `router.navigate("/progress")`. The docs only say it "will either push a new page onto the stack or unwind to an existing route", without saying which applies here.

## Risks / Trade-offs

- [Whether `dismissTo` also pops the **nested** Progress stack is inferred from the router source, not stated in the docs] → Task 4.1 (c) checks the calendar → day → session path on the device. If the day screen survives, implementation pauses and this decision is revisited (for example, popping the Progress stack to its top explicitly) rather than accepting a different landing screen.
- [Delete is one tap away from Edit] → It is a separate text action in the destructive colour and always asks for confirmation.
