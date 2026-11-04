## 1. Dependencies and shared UI

- [x] 1.1 Re-add `@react-native-community/datetimepicker` with `npx expo install`; check the jest mock setup in `test/mocks`
- [x] 1.2 Add `src/components/toast.tsx` (`showToast`, host mounted beside `DialogHost`) with component tests
- [x] 1.3 Add a local date-time display helper to `src/utils/date.ts` with unit tests

## 2. Service layer

- [x] 2.1 Add `startedAt` / `endedAt` to `SessionReplay` and optional `startedAt` / `endedAt` to `ReplayChanges` (`src/services/types.ts`); fill them in `getSessionReplay`
- [x] 2.2 Add the validated start/end write for completed sessions in `src/services/tracking.ts` and apply it first in `applyReplayChanges`
- [x] 2.3 Service tests: valid rewrite, day regrouping, end before start, future end, in-progress session, nothing written on failure

## 3. Replay edit UI

- [x] 3.1 Extend the draft (`src/utils/replay-draft.ts`) with start/end instants, the end-before-start / future-end check returning a toast reason, and an instant-level diff
- [x] 3.2 Add the "Started" and "Ended" picker fields (date then time) to Edit mode in `src/components/replay-view.tsx`; on a failed check show the toast and keep edit mode without saving anything
- [x] 3.3 Reload the replay after save in `src/app/progress/session/[sessionId].tsx` so the header and Graphs use the new start
- [x] 3.4 Component and screen tests for every scenario of the delta specs, with catalogue entries in the test catalogue

## 4. Docs

- [x] 4.1 Update `guidelines/SPEC-LLM-v2.md` (R-SES-RECORD, R-SESS-2, R-SESS-4, and the toast in the components section)
- [x] 4.2 Run lint, `npx tsc --noEmit` and `npm test`
