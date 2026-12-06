# Design

## Context

- The idle `RestTimer` renders Skip as an `IconButton` (`label="Skip rest timer"`, `disabled={!canAct}`, `onPress={onSkip}`). `IconButton` is a `Pressable` that forwards only `onPress`.
- `handleTimerSkip(e, i)` in `use-tracking-session.ts`:
  1. It checks `canActOn`.
  2. It calls `advanceTimers` (marks the timer `skipped`, slides and focuses).
  3. It calls `write("Could not save set", () => { recordSet(data, e, i); markStored(...) })`, and `recordSet` stores the set's **shown** reps and weight.
- `patchSet(e, i, patch)` updates the shown values and returns the new `Loaded`, as `handleRepsChange` uses it.
- The running badge's reset hold (`RESET_HOLD_MS` = 1000, a `longpress` accessibility action) is the existing hold pattern. `remove-finished-set-on-hold` adds `holdPulse()` (`src/utils/haptics.ts`, `expo-haptics`) and a `HoldBadge` helper.

## Goals / Non-Goals

**Goals:**
- One 1 s hold on Skip records the set with 0 reps, through the same path as a tapped skip.

**Non-Goals:**
- Holding Start, or a "skip the whole exercise" gesture.
- Changing what a tap does, or the R-TRK-8 gating.
- Changing the stored weight (it stays the shown weight, so seeds keep carrying forward per R-SES-SEED).

## Decisions

1. **`IconButton` forwards the hold props.** It gets optional `onLongPress`, `delayLongPress`, `accessibilityHint`, `accessibilityActions` and `onAccessibilityAction`, all passed to the `Pressable`. `disabled` already blocks them. This is the least intrusive change: the Skip control keeps its look, label and size.
2. **`RestTimer` gets an optional `onSkipZero`.** When it's set, the idle Skip button gets:
   - `onLongPress={onSkipZero}`, `delayLongPress={RESET_HOLD_MS}`
   - hint `"Hold to skip the set with 0 reps"`
   - `accessibilityActions=[{ name: "longpress", label: "Skip set with 0 reps" }]`, mapped to `onSkipZero`

   `onSkip` stays on `onPress`. When a long press fires, `Pressable` doesn't fire `onPress`, so a hold never skips twice.
3. **Hook: `handleTimerSkipZero(e, i)`.** It guards with `canActOn`, then:
   1. `const next = patchSet(e, i, { reps: 0 })`, so the screen shows 0.
   2. `advanceTimers(withTimer(…, { status: "skipped" }))`
   3. `holdPulse()`
   4. `write("Could not save set", () => { recordSet(next, e, i); markStored(next, e, i); })`

   It mirrors `handleTimerSkip`, but with the patched data, so the stored reps are 0. To keep one code path, `handleTimerSkip` becomes `skipWith(data)`, shared by both handlers. A failed write alerts and reloads, like a tapped skip. The pulse fires when the hold is accepted, the same moment the timer visibly flips to skipped.
4. **Haptics dependency.** If `remove-finished-set-on-hold` has already been applied, reuse its `holdPulse()`. Otherwise this change runs its task 4 (install `expo-haptics`, add `src/utils/haptics.ts`, the Jest mock and U-39) as its own first task, and the other change then skips that task. In both cases there's a single helper.
5. **Spec text in `guidelines/SPEC-LLM-v2.md`:**
   - R-TRK-8 gets "Skip held for one second skips with 0 reps".
   - R-TRK-9 / R-CMP-TIMER gets the Skip button's hold hint, its action and the pulse.
   - R-TRK-10 says the held skip stores 0 reps and the shown weight.

## Risks / Trade-offs

- [Accidental 0-rep set] A slow tap that lasts past 1 s records 0 reps. → One second is deliberate, the pulse signals it, and Replay corrects the reps (R-SESS-4). With `remove-finished-set-on-hold`, holding the Skipped badge also reopens the set at once, with 0 reps shown.
- [Weight stored for a set not lifted] The shown weight is stored with 0 reps. → That's intended. It matches Complete's not-performed sets (R-SES-COMPLETE), keeps the seed for next time, and graphs leave 0-rep sets out.
