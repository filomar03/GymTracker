# Proposal

## Why

The app has no logging. When something goes wrong in a session (a set not recorded, a stale card, a failed write), the only trace is the alert from `attempt`, with no record of which service calls ran, with which arguments, or which user action triggered them. Debugging means adding `console.log` by hand and removing it again.

## What Changes

- A small logger in `src/utils/log.ts`. It writes to the Metro/dev console in development builds and does nothing in release builds. It has levels (`debug`, `info`, `warn`, `error`) and areas (`svc`, `ui`), filtered by the `EXPO_PUBLIC_LOG_LEVEL` and `EXPO_PUBLIC_LOG_AREAS` environment variables. By default everything is shown in development.
- **Service level:** every public service function (the `workout.ts` and `tracking.ts` API listed in SPEC-LLM §6.1) is wrapped once at its definition. Each call logs its name, arguments, a short summary of its result, and its duration; a thrown error is logged with its message and then rethrown unchanged. A service call made from inside another one is logged indented under it. Internal helpers (`chain.ts`, `sliderRange`) are not wrapped.
- **UI level:** the user-action callbacks in the hooks and screens are wrapped with the same helper and logged by name, along with the focus loads in hooks and screens. `attempt` logs every failure it shows to the user. High-frequency paths (the 250 ms tracking tick, feedback keystrokes) log only when something happens: a timer expiring, or the alarm actually being silenced.
- No product behaviour change: release builds are unaffected, and service calls return and throw exactly as before.
- SPEC-LLM gains R-LAYER-4, so new service functions and handlers follow the same rule. SPEC.md gets a matching one-liner.

Assumptions (you skipped these two questions, so the recommended options were taken):
- The UI is covered by wrapping named handlers, not by logging every hook or effect.
- Logging is controlled by level and area through environment variables, not by a runtime toggle in the app.

## Capabilities

### New Capabilities
- `diagnostic-logging`: development-only logging of service calls and UI actions, how entries are formed and filtered, and that release builds stay silent.

### Modified Capabilities

## Impact

- New `src/utils/log.ts`.
- `src/services/workout.ts`, `src/services/tracking.ts`: the 22 API functions are wrapped (each declaration line and closing brace changes; the bodies don't).
- `src/components/dialog.tsx` (`attempt`).
- `src/hooks/use-tracking-session.ts`, `src/hooks/use-in-progress-session.tsx`.
- Screens with callbacks: Workouts home, Progress calendar, day, plan view, session detail. Components with actions: `plan-form.tsx`, `in-progress-choice.ts`, `replay-view.tsx`.
- `guidelines/SPEC-LLM.md` (R-LAYER-4), `guidelines/SPEC.md`.
- No new dependencies. A developer's own filter settings go in `.env.local`, which `.gitignore` already covers (`.env*.local`).
