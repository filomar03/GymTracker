# Design

## Context

`ResumeTabBar` (`src/components/resume-card.tsx`) renders the Resume card above the default `BottomTabBar` only when `getFocusedRouteNameFromRoute(descriptors[focusedTab].route)` is `"index"`. In expo-router 58 that value goes stale after Day → Workouts tab → Progress tab → back, so the card stays hidden on the calendar. The exact cause was never confirmed (a cached route object, or the tab re-navigating with nested params). An earlier apply of this change replaced the check with a counter of focused nested screens (`nestedFocused`, `useHideResumeCard`). That code is uncommitted, and with the corrected behaviour it is no longer needed.

The Progress day screen (`getDaySessions`) lists every session started that day, the in-progress one included. Workouts home and the calendar already refetch after Complete or Discard from the card through `useInProgressSessionChange`. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**
- The card shows on every screen inside the tabs, with no dependency on nested navigation state.
- Every other behaviour of the card is kept: it stays still on tab switches, is absent without a session, isn't shown over pushed screens, and has the same tap and hold.

**Non-Goals:**
- Diagnosing the stale nested navigation state: nothing reads it any more.
- Changing how the day screen is opened, or the tab press behaviour.

## Decisions

- **`ResumeTabBar` always renders `ResumeFooter`.** `ResumeFooter` already renders nothing without a session. Screens pushed on the root stack (tracking, create, edit, plan view, session detail) cover the whole tabs navigator, tab bar included, so they never show the card without any check. Keeping a visibility check would be code with nothing to decide.
- **Revert the nested-screen counter fully.** Remove `nestedFocused`, `enterNested` and `useHideResumeCard` from the provider, and the call from the day screen. Keeping them unused would invite a future screen to hide the card against the spec.
  - Alternative: keep the hook for a possible future nested screen that should hide the card. Rejected: no such screen is specified, and it is easy to add back.
- **The day screen reloads through `useInProgressSessionChange`.** It wraps its existing load in a callback and registers it, the same pattern as Workouts home and the calendar. The reload keeps the first-load forward rule as it is: only the first focus may forward to a single session, so a reload that shrinks the list to one stays on the screen.

## Risks / Trade-offs

- [The day screen loses the card's height] → Same as the two root screens; its list scrolls.
- [A future nested tab screen that should hide the card would need a mechanism again] → Out of scope; the spec now says the card shows on every tab screen.
