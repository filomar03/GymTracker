# Design

## Context

- `handleCardTap(plan)` (`src/app/(tabs)/workouts/index.tsx`): with `sessionInProgress()` non-null it always calls `showInProgressChoice`; otherwise it starts a session and pushes `/workouts/tracking/<plan.id>`.
- `sessionInProgress()` returns `{ id, planId, planTitle, startedAt }`, where `planId` is the version the session was started on.
- A plan modified mid-session clones (SC-01): the card then shows the clone C, while the session stays on the hidden original O. The Resume card pushes `/workouts/tracking/<inProgress.planId>`.
- KB-9: a double tap on a card starts a session on the first tap and shows the in-progress dialog over tracking on the second (UI-H08, `test.failing`).

## Goals / Non-Goals

**Goals:** one tap on the tracked plan's card resumes its session, whatever version the card shows.

**Non-Goals:** changing the choice for other plans, the Resume card, or the dialog's contents.

## Decisions

1. **Same chain, not same id.** A service read `isTrackingPlan(planId): boolean` is true when a session is in progress and its plan is in `getChainIds(planId)`. Comparing ids alone would show the dialog again after a mid-session edit, which is the case where the user most expects "the same workout".
2. **Open the session's own version.** The screen pushes `/workouts/tracking/<inProgress.planId>`, as the Resume card does, never the card's id (which could be a clone with no session).
3. **KB-9.** With this change the second tap of a double tap on a just-started plan resumes instead of opening the dialog. UI-H08 is re-run: if it now passes, KB-9 is retired per the known-bug workflow. If the second tap pushes a second tracking screen instead, that is recorded as a new known bug (pinned by a `test.failing`), not silently accepted.

## Risks / Trade-offs

- [A user who wanted to Complete or Discard from the card] → The Resume card's hold still offers Resume, Edit, Complete and Discard.
- [Double navigation on a double tap] → Decision 3 checks and records it.
