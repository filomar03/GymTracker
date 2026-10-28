# Design

## Context

`WorkoutsHome` (`src/app/(tabs)/workouts/index.tsx`) loads plans in a `useFocusEffect` and runs a one-time mount effect that calls `sessionInProgress()` and opens the in-progress dialog (`showInProgressPopup`). The same dialog opens when a plan card is tapped during a session. Plan cards use `SummaryCard` (title, secondary detail lines, tap and long-press callbacks). `sessionInProgress()` already returns `{ id, planId, planTitle, startedAt }`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- A persistent card that reflects the current in-progress state every time the screen is focused and after complete/discard.
- A card that is clearly separate from the plan cards, not mistaken for one, and an addition to them (the tracked plan's card is never hidden or changed).
- The same card visible from both tabs (Workouts home and Progress calendar).

**Non-Goals:**
- Changing the in-progress dialog, the tracking screen, services, or the schema.
- Showing a live elapsed timer on the card.

## Decisions

- **New `ResumeCard` component** (`src/components/resume-card.tsx`): a shorter, single-row card — accent stripe on the left, an accent "Resume" label over one detail line `"<planTitle> · Started <time>"`, and a chevron. Same radius, background, and tap/hold timing as the plan cards, but visually distinct. `onPress` opens `/workouts/tracking/${planId}`, `onLongPress` calls the existing `showInProgressPopup`. Reusing `SummaryCard` inside the list was tried first and rejected: it read as another plan card.
- **Placement**: pinned at the bottom of each tab's root screen, outside its `ScrollView` (the screen root becomes a `View` holding the scroll view and a `ResumeFooter`: hairline top border + card). It does not scroll with the content. On home it also shows in the "No plans yet." empty state (a session of a since-deleted plan can still be in progress); on Progress it uses the empty space under the calendar.
- **Shared across tabs, rendered per screen**: both tab root screens render the same `ResumeFooter`. Rendering it once in the tabs `_layout.tsx` was rejected: it would also cover the nested screens of each tab (tracking, create/edit, day, session detail), where it does not belong.
- **Addition, not replacement**: the home plan list is unchanged; the tracked plan's card keeps its position, content, and tap/hold behaviour (tap still shows the in-progress choice, R-HOME-5). The card adds a second entry point; nothing is filtered out.
- **Shared state**: a `useInProgressSession()` hook loads `sessionInProgress()` on focus and exposes `inProgress` and `refresh`. Each host screen also refetches its own data after complete/discard (home: plans, whose MRU order shifts; Progress: highlighted days, which gain the completed session's day). Starting a session from a plan card pushes the tracking screen; the card appears on the focus that follows when the user returns.
- **Shared dialog**: the in-progress choice moves out of the home screen into `showInProgressChoice(session, onChanged)`, used by the card's hold on both tabs and by the home plan-card tap guard. Resume pushes `/workouts/tracking/${planId}`, a root-stack screen, so from Progress it opens over the tabs and Back returns to Progress.
- **Startup popup removed**: delete the mount effect, `mountedRef`, and the `useEffect`/`useRef` imports. The popup stays only for plan-card tap during a session (R-HOME-5) and the card's long-press.
- **Start-time text**: `"Started today at 14:32"` for today, otherwise `"Started 21 Oct, 14:32"` (year when not current), built from the same locale time options as the day screen's start time. Moves to `src/utils/date.ts` since both screens use it, following `formatLastTracked`'s year rule.
- **Guidelines**: `SPEC-LLM.md` (R-HOME-5 and R-HOME-7 reworded, a new R-HOME rule for the card stating it is shared and additive, a new R-PROG rule citing it, headings unchanged) and `SPEC.md` (§6.1 card list and tap bullet, the Progress section, §7 rule 1 "on app startup", the `InProgressSession` row's purpose) are updated in the apply stage; behaviour is otherwise unchanged. Rule ids in `SPEC-LLM.md` are renumbered or appended without breaking the existing citations (R-HOME-7 is cited in R-HOME-5).

## Risks / Trade-offs

- [Users who relied on the launch prompt to finish a forgotten session now have to notice the card] → The card is pinned on both tab screens, including the home screen, which is the landing route.
- [A stale card if the session ends elsewhere while the screen stays mounted] → Sessions end only on the tracking screen or through the card/plan-card dialog; leaving tracking refocuses the tab screen, which refetches, and the dialog refreshes its host screen.
- [Tapping the card on Progress leaves the Progress tab] → Tracking (`workouts/tracking/[programId]`) is a root-stack screen above the tabs, so it opens over Progress and Back returns to Progress; no tab switch.
- [Long-press on the card is not discoverable] → Same as plan cards' hold gesture; tap, the primary action, resumes.
