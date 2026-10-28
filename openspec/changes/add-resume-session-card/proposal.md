# Proposal

## Why

An unfinished session is only surfaced by a dialog that pops up once on app start, so a user who dismisses it has no visible way back into the session, and the dialog interrupts every launch. Both tab screens (Workouts home and Progress calendar) should show the session in progress as a persistent card instead; the Progress calendar leaves a lot of empty space at the bottom that the card can use.

## What Changes

- The home screen (Workouts tab) and the Progress calendar (Progress tab) each show the same compact "Resume" card pinned at the bottom of the screen, outside the scrolling content and clearly separated from it, only while a session is in progress. It is a new card, distinct from the plan cards, showing "Resume", the plan being tracked, and when the session was started.
- The card is an addition, not a replacement: the plan card of the plan being tracked stays in the home list, in its usual position and with its usual content.
- Tapping the card opens the in-progress session on the tracking screen.
- Holding the card presents the existing in-progress choice (resume, complete, or discard), the same one shown when a plan card is tapped during a session.
- The card disappears as soon as no session is in progress (after completing or discarding), and appears again when one starts.
- **BREAKING**: the in-progress choice is no longer shown automatically on app start; the card replaces it. It is still shown when a plan card is tapped while a session is in progress.
- `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md` are updated at apply time to match (home screen rules and the global single-session rule).

## Capabilities

### New Capabilities

### Modified Capabilities
- `app-foundation`: "Home screen resolves an in-progress session" no longer presents the choice on startup and instead requires the Resume card, on both the home screen and the Progress calendar, with its tap and hold behaviour, as an addition to the plan cards.

## Impact

- `src/app/(tabs)/workouts/index.tsx`: removes the startup effect and its mount guard and the in-progress dialog (moved to shared code), renders the shared footer.
- `src/app/(tabs)/progress/index.tsx`: renders the shared footer and refetches its highlighted days after complete/discard.
- `src/components/resume-card.tsx`: new compact card component plus the pinned footer (divider + card).
- Shared in-progress code: a `useInProgressSession()` hook (`src/hooks/`), the in-progress choice dialog `showInProgressChoice` (`src/components/`), and the start-time helper (`src/utils/date.ts`).
- Specs: `openspec/specs/app-foundation/spec.md`, `guidelines/SPEC-LLM.md` (R-HOME-*, §8.1, R-PROG-*, §8.6), `guidelines/SPEC.md` (§6.1, the Progress section, §7 rule 1, `InProgressSession` row).
- No new dependencies, no service or schema changes (`sessionInProgress()` already returns what the card needs).
