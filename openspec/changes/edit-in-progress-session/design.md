# Design

## Context

See proposal.md for the motivation and specs/ for the required behaviour. This section covers only the current code that the approach depends on.

- `showInProgressChoice(session, onChanged)` (`src/components/in-progress-choice.ts`) builds the single in-progress dialog: Resume, Complete, Discard, Cancel. Both the Resume card's long-press (`ResumeFooter` in `src/components/resume-card.tsx`) and the plan-card tap on Workouts home call it.
- The session detail route `src/app/progress/session/[sessionId].tsx` loads `getSessionReplay(id)`, which does not check `ended_at`. A deep link to the in-progress session therefore opens today with Edit and Delete (KB-11, `test.failing` UI-SD10). `sessionRoute()` in `src/utils/routes.ts` builds the route object.
- The edit state lives in `useReplayEdit` and the draft helpers in `src/utils/replay-draft.ts`. `Draft.endedAt` is already `null` for a session in progress. `diff` already never reports an end when the draft's end is null. `dateProblem` currently returns `null` early for an in-progress draft. `ReplayView` hides the whole date card when `draft.endedAt === null`.
- `setSessionDates` (`src/services/tracking.ts`) throws for any in-progress session before it validates anything. `applyReplayChanges` writes dates first, so a rejected date leaves the sets and feedback unwritten. That is the all-or-nothing behaviour SS-22 and UI-SD14 rely on.
- The Resume card re-reads the in-progress session on tab focus (`useInProgressSession` → `useFocusEffect`). The tracking screen reads `startedAt` when it opens. A start saved on the session screen therefore reaches both with no extra plumbing: the session screen is pushed on the root stack over the tabs, and tracking is not mounted under it.

## Goals / Non-Goals

**Goals:**
- Reuse the existing session screen, Replay edit and date fields. Add no new screen and no edit-in-place on the Resume card.
- Keep the service as the authority. The UI checks a future start for a fast toast, and the service enforces it again.
- Close KB-11 as part of the same guard that admits the Resume-card path.

**Non-Goals:**
- Editing sets that have not been stored yet. Replay shows only stored sets (R-SES-RECORD), so for a session in progress it lists the sets performed so far. Unperformed sets stay the tracking screen's job.
- Plotting the in-progress session on any graph (R-SES-HISTORY is unchanged).
- Any change to the tracking screen, completion or discard.

## Decisions

### D1. The Resume card's Edit is an option of `showInProgressChoice`, on only for the card

Add an optional third parameter, `options?: { edit?: boolean }`. When it is set, an `"Edit"` button sits right after Resume, so the order is Resume, Edit, Complete, Discard, Cancel. Edit pushes `sessionRoute(session, { fromResume: true })`. `ResumeFooter` passes `{ edit: true }`, and the plan-card tap on home stays unchanged.

- *Alternative*: a separate dialog function for the card. Rejected because it would copy the Complete/Discard wiring that both callers share. R-HOME-7 calls it "the single in-progress choice", and one function with a flag keeps that true.

### D2. The route carries a "from the Resume card" marker, and the screen refuses an in-progress session without it

`sessionRoute(session, opts?)` adds the param `from: "resume"` when `opts.fromResume` is set. The screen reads `from` with `useLocalSearchParams`. When the loaded replay has `endedAt === null` and `from !== "resume"`, it renders `"Session not found"`, the same as an unknown id. A completed session ignores the marker.

- *Alternative A*: an in-memory "grant", a module variable that the Edit button sets and the screen consumes. Rejected because it is hidden global state that a fast refresh or remount loses, and it is awkward to drive from the router-level tests.
- *Alternative B*: guard in the service, so that `getSessionReplay` returns null for an in-progress session. Rejected because the Resume path needs the same read. A parameterised service read would add API surface just to carry a navigation concern.
- Trade-off: a hand-written deep link that includes `?from=resume` would still open the session. The spec's guarantee is about the app's own navigation. In-app, only the Resume card builds that route, and no Progress screen does. See Risks.

### D3. Service: an in-progress branch in `setSessionDates`

Replace today's blanket throw with a branch. For a session in progress:

1. If `dates.endedAt !== undefined`, throw `Cannot set the end of session N: it is still in progress`.
2. Validate the start's stored form, as today.
3. If the start is after `Date.now()`, throw `A session cannot start in the future`.
4. Write only `started_at`.

The completed branch is unchanged. It needs no future-start check, because "end ≤ now" and "start ≤ end" already imply it. `applyReplayChanges` needs no change, since it already validates the dates first.

`completeSession` reads `started_at` from the row and never rewrites it. A moved start therefore survives completion, and the day reads group the session on its local day.

### D4. Draft and Replay view

- `dateProblem`: for a draft with `endedAt === null`, return `"The start cannot be in the future."` when the start was changed and is after now, else `null`. The completed path is unchanged. An untouched start is never checked, consistent with "a clock moved back never blocks saving a set".
- `diff`: no change. It already reports `startedAt` when changed and never `endedAt` for a null end.
- `ReplayView`: show the date card whenever `draft !== null`. Render `"Started"` always and `"Ended"` only when `draft.endedAt !== null`.

### D5. Session screen in-progress mode

`const inProgress = replay.endedAt === null` inside `SessionDetail`:

- Header: `[date, start, inProgress ? "In progress" : duration]`. The no-duration-without-end branch already exists.
- App bar: in read-only Replay, Edit alone when in progress, and Delete + Edit otherwise. The editing bar (Cancel/Save) is unchanged.
- Graphs page: when in progress, `<CenteredMessage text="Graphs are available once the session is complete" />` instead of `<GraphsView>`. The `SwipePager` keeps two pages, so tab tap, swipe and the draft-survives-switch behaviour (R-SESS-1) are unchanged.
- The title link to the plan version stays (R-SESS-5).

### D6. Spec and docs in the same change

Update `guidelines/SPEC-LLM-v2.md` in the same change:

- R-HOME-7: Edit, on hold only.
- R-PROG-2b: the only path, and a deep link shows "Session not found".
- R-SES-RECORD: the in-progress start rule.
- §4.8 preamble ("Reachable only for completed sessions" gains the exception).
- R-SESS-2: Started only.
- R-SESS-3: the placeholder.
- R-SESS-4: the future-start toast.
- R-SESS-6: no Delete when in progress.
- R-SESS-7: "In progress" in place of the duration; drop "(unreachable, R-PROG-2b)".
- R-CMP-RESUME: hold.

`guidelines/db_schema` does not change. In `guidelines/known bugs`, KB-11 is closed, and UI-SD10 changes from `test.failing` to a normal test. The test catalogue entries are listed in tasks.md.

## Risks / Trade-offs

- **A crafted `?from=resume` deep link opens the in-progress session.** → This is acceptable for a single-user offline app. The opened screen is the same one the Resume card opens, and it offers no Delete. The guarantee that matters, that no Progress path leads there, holds. If it is ever needed, D2 can switch to an in-memory grant with no spec change.
- **A start edit changes the tracking screen's elapsed minutes and the Resume card label.** → This is intended: they read the stored start. The Resume card refreshes on tab focus and tracking reads on open. A test covers the card after Back.
- **Opening Edit from the Progress day screen dismisses that screen (R-DAY-5).** → This is the same behaviour as tapping the card to open tracking today (UI-DY05). Back lands on the calendar. No change.
- **Delete is hidden but the title link stays.** → From the plan view the user can edit or delete the plan while a session is in progress. Those paths are already governed by the chain-attack rules (SC tests), so there is no new exposure.
- **Five dialog buttons.** → The app dialog stacks buttons vertically once there are more than two (`dialog.tsx`), so all five fit at phone width without layout work.

## Migration Plan

No data migration. Stored rows are unchanged, and only the set of writes that are allowed grows. To roll back, revert the commit. An in-progress session whose start was moved stays valid data either way.
