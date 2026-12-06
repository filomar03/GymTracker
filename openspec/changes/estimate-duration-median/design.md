# Design

## Context

- `getEstimatedDuration(planId)` (`src/services/workout.ts`) returns `estimateDurationSeconds(getPlanSessions(planId))`. `getActivePlans` uses it for each card's `estimatedDurationSeconds`.
- `getPlanSessions` returns the sessions of exactly this version ordered `started_at ASC, id ASC`, in-progress ones included.
- `estimateDurationSeconds` (`src/services/chain.ts`) maps each session through `sessionDurationSeconds`, which gives null in progress, for an unparsable instant and for an end before the start. It drops the nulls and averages the rest.
- The home card formats the seconds with `formatMinutes` (at least 1 min), so a fractional median is fine.

## Goals / Non-Goals

**Goals:**
- The median of the 10 most recent usable completed durations, per plan version.

**Non-Goals:**
- Making the window size configurable, or the estimate chain-wide.
- Changing the card's text or rounding (R-HOME-2), or the day and session durations (R-SESS-7).
- Moving the work into SQL: a plan has few sessions, so the in-memory read stays cheap.

## Decisions

1. **The change stays inside `estimateDurationSeconds`.** It filters the usable durations as it does today, keeping the input order (oldest first, as `getPlanSessions` returns them). It takes the last `ESTIMATE_WINDOW = 10` of them, sorts that copy numerically, and returns the middle value, or the mean of the two middle values for an even count. It returns null when none is left. The 10 are picked **after** the filter, so an unusable or in-progress session never takes a slot. This follows the user's "last 10 sessions" in the sense of the last 10 that have a duration. The function relies on its input being in start order and says so in its doc comment. The only caller passes `getPlanSessions`, which is ordered. Alternative: sort by `started_at` inside the function. Rejected, because ordering is the job of the query that's already shared.
2. **The name stays.** It's still "the estimate". Renaming would only cause churn in tests and imports. The doc comments of `estimateDurationSeconds` and `getEstimatedDuration` change to say "median of the 10 most recent".
3. **Spec text.** R-PLAN-ESTIMATE in `guidelines/SPEC-LLM-v2.md` becomes: median duration of the plan version's 10 most recent completed sessions (by start), with the even-count rule; none when it has none; in-progress and unusable sessions never count or take a place.

## Risks / Trade-offs

- [Visible change] An existing estimate can jump when the user upgrades, for plans with outliers or a long history. → That's what the change is for. No migration is needed, because the estimate is computed on read.
- [Order dependence] A future caller that passes unordered sessions would get the wrong window. → The doc comment states the precondition, and U-13 covers the order.
