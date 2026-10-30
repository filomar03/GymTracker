# Design

## Context

The day screen (`src/app/(tabs)/progress/day/[date].tsx`) lives in the Progress tab's nested stack; the session detail is a root-stack route outside the tabs. The screen already uses `router.replace` for its first-load auto-forward, which shows `replace` works from it to the session route. Cards currently `router.push` the detail. The screen reloads with `useFocusEffect`.

## Goals / Non-Goals

**Goals:**
- Back from a session opened from the day list lands on the calendar.
- Any loss of focus of the day screen removes it from the stack.

**Non-Goals:**
- Changing the calendar's own tap logic (single session → detail, several → day screen).
- Changing delete behaviour (R-DAY-3 reloads in place, R-SESS-6 returns to the calendar).

## Decisions

- **Card tap keeps `router.push`; the pop-on-blur removes the day screen.** `router.replace` was rejected: the session detail is a root-stack route, so expo-router resolves the replace at the root stack and replaces the focused `(tabs)` route, not the day screen, leaving nothing to go back to. Push followed by the blur pop yields the intended stack (`(tabs)` with the calendar, then the detail).
- **Pop on blur:** on the screen's `blur` navigation event, dispatch a pop targeted at the day route's own key (not at the focused route, which is by then another screen). Alternative: `useFocusEffect` cleanup calling `router.back()`; rejected because at cleanup time the focused route is no longer the day screen, so it could pop the wrong screen.
- **Guard against double removal:** a screen already replaced or popped must not be popped again; the blur handler runs only while the route is still in the stack.
- **Reload logic stays** on focus; since the screen is gone after blur, a returning user always gets the calendar, which refreshes itself on focus.

## Risks / Trade-offs

- [Opening tracking from the Resume card or hold dialog while on the day screen removes the day screen] → Intended by the requirement; the user returns to the calendar.
- [Replace/pop across the tab and root navigators may behave differently on Android vs iOS] → Verify manually on device for card tap, tab switch, Resume-card tap and Back; fall back to push + pop-on-blur if needed.
- [Pop during a transition could flash or skip an animation] → Check visually; dispatch after the blur event, not during render.
