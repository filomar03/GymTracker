# Proposal

## Why

With a session in progress, opening the Progress day screen, tapping the Workouts tab, tapping Progress again and then going back from the day screen to the calendar leaves the Resume card hidden on the calendar. The card only comes back after another Workouts → Progress round trip.

The card is hidden there only because R-HOME-8 says it must not show on nested tab screens (the day screen), and that rule is wrong. The card belongs on every screen inside the tabs. Showing it everywhere also removes the bug at its source: the tab bar no longer has to work out which nested screen is focused.

## What Changes

- The Resume card is shown on every screen inside the tabs: Workouts home, the Progress calendar and the Progress day screen. Screens pushed over the tabs (tracking, create, edit, plan view, session detail) still don't show it. **Behaviour change** to R-HOME-8.
- As a consequence, the card is always back on the calendar after going back from the day screen, whatever tab switches happened in between.
- The day screen reloads its list after the session is completed or discarded from the card's hold dialog, because today's list includes the in-progress session.
- A regression scenario for the Day → Workouts → Progress → back sequence is added.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: "Resume card is a shared element above the tab bar" is replaced by "Resume card is shared across all tab screens", which shows the card on nested tab screens too. It is removed and re-added rather than modified, because a modified requirement cannot drop its "Card hidden on a nested tab screen" scenario.

## Impact

- `src/components/resume-card.tsx` (`ResumeTabBar`): renders the card whenever a session is in progress and no longer uses `getFocusedRouteNameFromRoute`.
- `src/hooks/use-in-progress-session.tsx` and `src/app/(tabs)/progress/day/[date].tsx`: revert the nested-screen counter and `useHideResumeCard` added by an earlier apply of this change. The day screen calls `useInProgressSessionChange` to reload its list.
- `guidelines/SPEC-LLM.md` (R-HOME-8, and R-PROG-3 / §8.7 Day where they touch the card) and the matching passages in `guidelines/SPEC.md`.
- No new dependencies.
