# Tasks

The repo has no test runner yet (`add-test-suite` is in flight), so tasks are verified with typecheck, lint, throwaway scripts and the running app.

## 1. Weight axis range

- [x] 1.1 Create `src/utils/graph-axis.ts` with `weightAxis(lowestAverage, heaviest)` per decision 1 of design.md. Verify with a throwaway script: lowest 62 / heaviest 80 → 60..85; lowest exactly 60 → 55; 61.25 → 60; lowest 3, 5 and 0 → 0; 59.9999999 → 55; 20 / 53.75 → 15..55; all zero → 0..5; heaviest exactly 50 → top 55.
- [x] 1.2 In `src/components/progress-graph.tsx`, compute the range from the lowest average and heaviest weight of `points`, map heights with `(w - min) / (max - min)`, and use `min` for the baseline, the cut lines' lower end and the first tick (`[min, mid, max]`). Verify `npx tsc --noEmit` and `npx expo lint` pass, and in the app: a graph with weights 62–80 shows "60 kg / 72.5 kg / 85 kg" with the baseline at 60, a graph reaching 0–5 kg still starts at 0 kg, the red/blue 3 px offset, dots, tooltips and cut lines still sit on their points.
- [x] 1.3 Update the `ProgressGraph` doc comment, `guidelines/SPEC-LLM-v2.md` R-CMP-GRAPH-3 (axis start, labels) and the catalogue entry C-G04 in `openspec/changes/add-test-suite/test-catalog.md` if that change is unarchived. Verify by re-reading them against the "Graphs view" delta scenarios on the axis.

## 2. Drag from anywhere

- [x] 2.1 In `progress-graph.tsx`, make `onActivate` select the session nearest to the finger-down x (calling `onSelectedChange` only when it differs) and drop the `dragAt = -1` guard so `onUpdate` always follows; keep the gesture config and `onPress` untouched. Verify `npx tsc --noEmit` and `npx expo lint` pass, and with a finger on a device or emulator: a drag with no tooltips opens them on the touched session and follows the finger; a drag starting far from an open selection moves it; a tap on the selected session still closes it; vertical drags still scroll; swiping on a dense graph still switches tabs. Note if injected `adb` drags cannot drive the gesture (see design risks).
- [x] 2.2 Update the `ProgressGraph` doc comment, `guidelines/SPEC-LLM-v2.md` R-CMP-GRAPH-9 and the catalogue entry C-G10 if `add-test-suite` is unarchived. Verify by re-reading them against the three drag scenarios of the delta.

## 3. Integration

- [x] 3.1 Run `npx tsc --noEmit`, `npx expo lint` and `openspec validate graph-axis-floor-and-free-drag --strict`; verify all pass.
- [x] 3.2 Walk the Graphs tab on a session with weights well above 0 kg: axis start and labels, both lines readable, cuts, the date tooltip near the baseline, drag from nowhere, drag during a selection, tap to close, vertical scroll. Verify each against its delta scenario.
