# Design

## Context

Services are synchronous functions exported from `src/services/workout.ts` (8 in the SPEC-LLM §6.1 table) and `src/services/tracking.ts` (14). `chain.ts` holds internal helpers that screens don't import. Every UI write already goes through `attempt(title, action)` in `src/components/dialog.tsx`. UI logic lives in `useCallback`s and `useFocusEffect`s in two hooks and five screens, plus a few component actions. There is no logging today and no test runner. `EXPO_PUBLIC_*` variables are inlined at build time, must be read as `process.env.EXPO_PUBLIC_X` with dot access, and need a full reload after a change (Expo env-var guide). See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**
- One helper that wraps a function once at its definition and logs every call, used the same way for services and UI handlers.
- Readable nesting: a UI action, then the service calls it made, then their own nested calls.
- Zero cost and zero output in release builds.

**Non-Goals:**
- Persisting logs, exporting them, or a log viewer in the app.
- A runtime toggle; filtering is by environment variable only.
- Logging the DB layer (`src/db`), rendering, or every effect.
- Async support beyond noting that a Promise was returned (nothing in scope is async).

## Decisions

- **`src/utils/log.ts` exports `log` and `traced`.**
  - `log.debug|info|warn|error(area, message)` writes one line.
  - `traced(area, name, fn)` returns a function with `fn`'s exact type (`<A extends unknown[], R>(…, fn: (...args: A) => R) => (...args: A) => R`). The returned function logs the call and passes the arguments, return value and thrown error through unchanged.
  - Areas are `"svc"` and `"ui"`. Service calls log at `debug` and UI actions at `info`, so `LOG_LEVEL=info` shows just the user flow. Thrown errors log at `warn`.
- **Configuration is read once, at module load.**
  - Logging is enabled when `__DEV__` is true; `EXPO_PUBLIC_LOG_LEVEL` sets the minimum level (`debug` by default, or `off`); `EXPO_PUBLIC_LOG_AREAS` is a comma list (`svc,ui` by default).
  - An unrecognised value falls back to the default.
  - When an area is disabled or `__DEV__` is false, `traced` returns `fn` itself and `log.*` returns immediately, so release builds pay nothing.
  - The values are inlined at build time, so reading them once is correct. The module's doc comment lists the variables and says that changes need a full reload.
- **Everything prints through `console.log`, with the level in the prefix.** In development, `console.warn` and `console.error` also raise LogBox toasts on the device, which would cover the UI on every expected rule violation. Format: `[svc] tracking.updateSet(12, 2, 3, {"weight":40}) → undefined 0.4ms`, and for a throw, `[svc] WARN tracking.startSession(4) ✗ "A session is already in progress" 0.3ms`.
- **Nesting uses a frame stack, and opening lines print only when needed.**
  - Each traced call pushes a frame.
  - A call with nothing logged inside it prints a single line when it returns.
  - When a nested line is about to print, any parent frame whose header hasn't printed yet prints `name(args)` first. That parent then closes with `← result 2.1ms` on its own line.
  - Indentation is two spaces per depth. A frame filtered out by level or area is not on the stack, so a visible child is never orphaned under a hidden header.
  - Alternative: print entry and exit lines for every call. Rejected because it doubles the output for the common leaf call.
- **Values are summarised, not dumped.**
  - Arguments and results are formatted by one function: `null`, `undefined`, numbers and booleans as-is; strings quoted and cut at 60 characters; arrays as `Array(n)`; objects as JSON cut at 80 characters with `…`; functions as `fn`.
  - This keeps `TrackingState` and `PlanCard[]` to one short line.
  - Timing uses `performance.now()`, rounded to 0.1 ms.
- **Services are wrapped at their definition.** Each public function becomes, for example, `export const createPlan = traced("svc", "workout.createPlan", function createPlan(input: PlanInput): number { … });`.
  - The JSDoc stays on the export, the body's indentation doesn't change, and the screens' imports are untouched.
  - Calls between public functions (`getActivePlans` → `getEstimatedDuration`, `deleteSession` → `runDeferredHardDelete`, `startSession`/`getTrackingState` → `sessionInProgress`) go through the wrapper and show nested, which is wanted.
  - `const` exports are not hoisted, but nothing calls a service at module load, and `workout.ts` does not import `tracking.ts`, so there is no cycle.
  - Not wrapped: `chain.ts`, `sliderRange` (called once per set on every render), and private helpers.
  - Alternative: one barrel module re-exporting wrapped functions. Rejected because 13 files import the service modules directly, and calls inside a module would bypass the barrel.
- **UI handlers are wrapped inside their `useCallback`**, e.g. `useCallback(traced("ui", "tracking.timerSkip", (e, i) => { … }), [deps])`, and focus loads are wrapped the same way.
  - Names are `<screen-or-hook>.<action>`.
  - Hot paths log explicitly instead of being wrapped:
    - `finishExpired` logs `log.info` only when timers expired.
    - `stopRinging` logs only when it actually silences a ringing timer.
    - `setFeedbackText` (keystrokes) and the tick interval are not logged.
- **`attempt` logs its failure** at `warn` (area `ui`) with the title and message, before showing the dialog. When the error came from a service, the service's own warning appears just above it.

## Risks / Trade-offs

- [React strict/dev double-invocation can log a focus load twice] → Development only and visible as such; no workaround.
- [Some lists produce many nested lines, e.g. `getActivePlans` with one `getEstimatedDuration` per plan] → They are `debug` lines; `LOG_LEVEL=info` or `LOG_AREAS=ui` hides them.
- [A new service function or handler that isn't wrapped goes unlogged] → R-LAYER-4 in SPEC-LLM states the rule, and the `traced` doc comment repeats it.
- [Arguments can include user text, such as feedback] → They are written only to the local development console.
- [Turning `export function` into `export const` changes the diff of 22 declarations] → Each changes only its first and last line, so the diff stays mechanical.
