# Tasks

## 1. Spec source of truth

- [x] 1.1 Update `guidelines/SPEC-LLM-v2.md` as listed in design D6, citing no new rule ids:
  - R-HOME-7: Edit, on Resume-card hold only.
  - R-PROG-2b: the only path to the session's detail; a deep link shows "Session not found".
  - R-SES-RECORD: the start of the session in progress is rewritable, never after now; its end is not rewritable.
  - §4.8 preamble: the exception to "completed only".
  - R-SESS-2: Started field only.
  - R-SESS-3: the Graphs placeholder.
  - R-SESS-4: the future-start toast.
  - R-SESS-6: no Delete when in progress.
  - R-SESS-7: "In progress" in place of the duration; drop "unreachable".
  - R-CMP-RESUME: hold.

  Verify by re-reading each rule against `specs/` and confirming that `guidelines/db_schema` needs no edit.

## 2. Service: start of the session in progress (D3)

- [x] 2.1 In `setSessionDates` (`src/services/tracking.ts`), replace the in-progress throw with the D3 branch: reject an end, validate the start's stored form, reject a start after now, and write `started_at` only. Update its doc comment. Verify with `npx tsc --noEmit`.
- [x] 2.2 Rewrite SS-18 in `__tests__/services/session-dates.test.ts` and in `guidelines/test catalog`. It becomes: an end for the session in progress, alone or with a start, is rejected, writes nothing, and the session stays in progress. Verify that `npm test -- session-dates` passes.
- [x] 2.3 Add tests and catalogue entries, then verify that `npm test -- session-dates` passes:
  - **SS-25**: a new start of the session in progress is written, its end stays null, and it is still `sessionInProgress`.
  - **SS-26**: a start after now, or not in the stored form, is rejected, and the start is unchanged.
  - **SS-27**: `applyReplayChanges` on the session in progress writes the start with set and feedback changes; a future start writes none of them; completing afterwards keeps the moved start and the day reads list it on that start's local day.

## 3. Draft and Replay view (D4)

- [x] 3.1 In `src/utils/replay-draft.ts`, make `dateProblem` return "The start cannot be in the future." for an in-progress draft whose changed start is after now. Update U-27 in the catalogue and its test in `__tests__/components/helpers.test.ts`, where "a session in progress is not checked" now means "only a changed future start is checked". Verify that `npm test -- helpers` passes.
- [x] 3.2 In `src/components/replay-view.tsx`, show the date card whenever editing, with "Ended" only when `draft.endedAt !== null`. Rewrite C-R07 (test and catalogue) so that a session in progress shows "Started", prefilled, and no "Ended". Add **C-R11**: picking a new start for a session in progress reports `{ startedAt }` and no `endedAt` through `onSave`, and a future start shows the toast and calls nothing. Verify that `npm test -- replay-view` passes.

## 4. Route marker and session screen (D2, D5)

- [x] 4.1 Extend `sessionRoute(session, opts?)` in `src/utils/routes.ts` with `fromResume`, which adds the param `from: "resume"`. Add the case to `__tests__/utils/routes.test.ts`, with a catalogue entry **U-35** (pure units, next to U-08). Verify that `npm test -- routes` passes.
- [x] 4.2 In `src/app/progress/session/[sessionId].tsx`, read `from`. For an in-progress replay without `from === "resume"`, render "Session not found". Flip UI-SD10 from `test.failing` to a passing test (title without KB-11) and close KB-11 in `guidelines/known bugs` (status and tests line). Verify that `npm test -- session-detail` and `npm test -- known-bugs` pass.
- [x] 4.3 Make the in-progress mode work in the same screen:
  - The header reads "… · In progress".
  - No Delete in the read-only app bar.
  - The Graphs page is `CenteredMessage` "Graphs are available once the session is complete".

  Add tests and catalogue entries in `__tests__/screens/session-detail.test.tsx`, then verify that `npm test -- session-detail` passes:
  - **UI-SD23**: the header reads "Thu 12 Nov 2026 · 18:05 · In progress".
  - **UI-SD24**: only Edit is in the app bar; Edit, Save and Cancel still work.
  - **UI-SD25**: Graphs shows only the placeholder; an unsaved Replay edit survives a switch to Graphs and back.
  - **UI-SD26**: saving a new start updates the header, the session stays in progress (`ended_at` NULL), and a future start shows the toast and writes nothing.

  Update the R-SESS-7 wording of UI-SD02/UI-SD18 only if a title needs it.

## 5. Resume card Edit (D1)

- [x] 5.1 Add `options?: { edit?: boolean }` to `showInProgressChoice` (`src/components/in-progress-choice.ts`), with an "Edit" button after Resume that pushes `sessionRoute(session, { fromResume: true })`. Pass `{ edit: true }` from `ResumeFooter` only, and update both doc comments. Verify with `npx tsc --noEmit`.
- [x] 5.2 Extend C-M04 (`__tests__/components/resume-card.test.tsx` and the catalogue), or add **C-M09**: holding the card shows Resume, Edit, Complete, Discard and Cancel in that order. Add **UI-H20** in `__tests__/screens/home.test.tsx`: a plan-card tap during a session shows no Edit. Verify that `npm test -- resume-card home` passes.
- [x] 5.3 Add **UI-N10** in `__tests__/screens/navigation.test.tsx`: hold → Edit from Workouts and from Progress opens the session screen of the in-progress session over the tabs (no Resume card on it). After a saved start edit and Back, the Resume card shows the new "Started …" time, and the Progress calendar still does not highlight the day. Verify that `npm test -- navigation` passes.

## 6. Integration checks

- [x] 6.1 Run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run test:coverage`. All must pass, and the catalogue, known-bugs and rule-coverage meta tests must stay green. Report any failure.
- [x] 6.2 Run `openspec validate edit-in-progress-session --strict` and confirm it is valid.
