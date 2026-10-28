# Tasks

## 1. Graph rendering

- [x] 1.1 In `src/components/progress-graph.tsx`, replace the min/max scale with a 0-based one (`yMax = max of point.max`, fallback 1 when 0, ticks 0 / half / yMax) and verify an exercise with weights 60-80 shows "0 kg" as the lowest label and no label or dot below the baseline.
- [x] 1.2 Draw the 0 grid line as the baseline and verify an all-zero exercise renders both lines on it without errors.
- [x] 1.3 Add the vertical marker line at `x(currentIndex)` (only when `currentIndex >= 0`), drawn before the series, leaving the enlarged current points as they are; verify by opening an old session of a multi-session exercise that all later sessions are still plotted and the line sits on the opened session, and that a session without sets of the exercise shows no line.
- [x] 1.4 Update the `ProgressGraph` doc comment to describe the zero baseline and the marker, then run `npx tsc --noEmit` and `npx expo lint` and verify both pass.

## 2. Spec documentation

- [x] 2.1 Update R-SESS-3 in `guidelines/SPEC-LLM.md` (zero baseline, vertical marker added alongside the unchanged enlarged points, all chain sessions plotted) and the Graphs tab text in `guidelines/SPEC.md`; verify both describe the same behavior as the delta spec.

## 3. Line offset and current-session highlight

- [x] 3.1 In `src/components/progress-graph.tsx`, shift the red series (segments and dots) up by a fixed 3 px; verify a session whose sets all share one weight shows both lines, red just above blue.
- [x] 3.2 Color the vertical marker and the current session's enlarged dots on both lines yellow (amber constant); verify on an old session that the line and both dots are yellow at the same x.
- [x] 3.3 Add a yellow "Current session" legend entry shown only when `currentIndex >= 0`; verify it appears for graphs with the opened session's point and is absent for an exercise the opened session did not record.
- [x] 3.4 Update R-SESS-3 in `guidelines/SPEC-LLM.md` and the Graphs tab text in `guidelines/SPEC.md` (red offset, yellow marker and dots, legend entry), then run `npx tsc --noEmit` and `npx expo lint` and verify both pass.
