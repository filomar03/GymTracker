# Design

## Context

`SessionScreen` (`src/app/progress/session/[sessionId].tsx`) renders the header from `getSessionReplay`, whose `SessionReplay` already has `startedAt` and `endedAt` (added by `edit-session-dates`) and is reloaded after each Replay save. The day screen formats the time with a private `formatStartTime` and the duration with `formatMinutes` (`≈ N min`, min 1) from `src/utils/date.ts`, using the service's `durationSeconds`. `formatMinutes` is also the home screen's estimate. Replay itself shows no header values.

## Goals / Non-Goals

**Goals:**
- Show start time and duration beside the date, with formats identical to the day screen.

**Non-Goals:**
- No service or schema change; no end time displayed; no change to Replay or Graphs.

## Decisions

- **Compute the duration in the screen from `startedAt`/`endedAt`** with a small pure helper `durationSeconds(startedAt, endedAt)` in `src/utils/date.ts` (never negative, and not rounded so that only `formatDuration` rounds, as for the day cards), then `formatDuration`. Alternative: add `durationSeconds` to `SessionReplay`: rejected, it would duplicate two fields already present.
- **Move `formatStartTime` into `src/utils/date.ts`** and use it in both the day screen and the header, so the two cannot drift. 
- **Recorded durations drop the `≈`.** A new `formatDuration` (`N min`, at least 1) is used by the header and the day cards, which show a measured duration; `formatMinutes` (`≈ N min`) stays for the home screen's estimate.
- **Single line**: `"{date} · {time} · {duration}"` in the existing secondary-colour text, so the header height stays the same; wrapping on narrow widths is acceptable.
- A session without an `endedAt` cannot reach this screen (R-PROG-2b); if it ever does, omit the duration instead of showing a wrong value.

## Risks / Trade-offs

- [Rounded minutes differ from the day card by rounding source] → both use `formatDuration` on the same start/end, so they agree.
