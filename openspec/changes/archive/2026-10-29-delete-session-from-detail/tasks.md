# Tasks

## 1. Replay view

- [x] 1.1 `src/components/replay-view.tsx`: add an `onDelete: () => void` prop (documented in `ReplayViewProps`). When not editing, render a "Delete" `Pressable` text action in `theme.destructive` (styled like Cancel, `accessibilityLabel="Delete"`) before the Edit button. Render nothing new while editing. Update the component's doc comment. Verify with `npx tsc --noEmit`, which flags the missing prop at the call site until 2.1 lands

## 2. Session screen

- [x] 2.1 `src/app/progress/session/[sessionId].tsx`: pass `onDelete`. It shows `showConfirm("Delete this session?", \`"<title>" and its recorded data will be removed.\`, "Delete", …, true)`, and on confirm runs `attempt("Could not delete session", () => deleteSession(id))`, then `router.dismissTo("/progress")` only on success. Update the screen's doc comment. Verify with `npx tsc --noEmit` and `npx expo lint`

## 3. Specs

- [x] 3.1 `guidelines/SPEC-LLM.md`: add R-SESS-6 (Delete next to Edit while read-only, confirm, R-SES-DELETE, then back to the Progress calendar from either entry path; cancel changes nothing) and update the known-limitations line "Session delete has UI only via Discard and the day-screen long-press (R-DAY-3)" to include R-SESS-6. Verify with `grep -n "R-SESS-6" guidelines/SPEC-LLM.md`
- [x] 3.2 `guidelines/SPEC.md`: matching human-oriented bullet in the session detail section (§6.8), edited only at the lines found by searching

## 4. Verify

- [x] 4.1 Manually, on the device: (a) calendar → a day's only session → Delete → Cancel: nothing changes. (b) Delete → confirm: the calendar is shown on the same month and the day is no longer highlighted. (c) calendar → day with two sessions → day screen → one session → Delete → confirm: the calendar is shown (not the day screen), the day is still highlighted, and tapping it opens the remaining session directly; going back from it returns to the calendar. (d) In edit mode no Delete is shown
