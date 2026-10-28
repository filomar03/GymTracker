# Design

## Context

See proposal.md for motivation. Relevant current state:

- `src/services/workout.ts` already exposes `createPlan(input: PlanInput): number` (validates title + per-exercise name/sets/reps/rest and throws descriptive `Error`s, inserts a chain root, returns the plan id) and `src/services/types.ts` pins the view models it consumes: `PlanInput { title, exercises }` and `ExerciseBlock { name, tips?, sets, reps, restSecs }`. The DB layer needs no changes.
- `src/app/workouts/create.tsx` is a `PlaceholderScreen`; the root stack already declares the route (`src/app/_layout.tsx`, `<Stack.Screen name="workouts/create" />`), so the Material app bar (back arrow + title) renders automatically.
- Home screen conventions to follow (`implement-home-screen`): thin screen, all writes through service methods, errors surfaced with `Alert.alert`, components in `src/components/` with kebab-case filenames, Material styling via `ThemedView`/`ThemedText`, `Colors`, and `Spacing`.
- Drag-to-reorder must use already-installed dependencies: `react-native-gesture-handler` and `react-native-reanimated` are in `package.json`; no third-party reorderable-list library is installed.
- The plan edit screen will need the same reorderable, editable exercise list; the component built here should be reusable there (this change does not implement the edit screen).

## Goals / Non-Goals

**Goals:**

- A working create screen: title field, editable exercise rows (name, tips, sets, reps, rest), add/remove controls, drag-to-reorder, and a Save action that persists a new chain root via `createPlan` and returns to the home screen.
- A reusable, presentational `ExerciseRow` component in `src/components/` styled with the existing theme primitives.
- Idiomatic, minimal React Native code: no new dependencies, no service/DB changes, no domain logic in the screen.

**Non-Goals:**

- No changes to `src/services/`, `src/db/`, the schema, or the other screens (view/edit/tracking/progress stay placeholders until their own changes).
- No inline field-level error UI; validation errors are surfaced with the app's existing `Alert.alert` pattern.
- No persistence until Save; no prefill from existing plans (creation always starts a fresh chain root).
- Web-specific drag behavior: native platforms are the target; the shared gesture implementation is used as-is.

## Decisions

### 1. Screen + one reusable row component
- **Choice:** `src/app/workouts/create.tsx` owns the form state and wiring; `src/components/exercise-row.tsx` is a presentational, props-driven row (draft values, `onChange` patch callback, `onDelete` callback, drag props) that the screen composes. The row exports its draft-field type so the screen's list state can reuse it.
- **Why:** Mirrors the `implement-home-screen` split (screen state + presentational `PlanCard`), keeps the row reusable by the later edit screen, and keeps components in `src/components/` per project convention. Alternative: screen-local row — rejected; the edit screen will need the same component and a duplicated copy would drift.

### 2. Draft form state: string fields, service-side validation
- **Choice:** The screen holds `title: string` and `exercises: DraftExercise[]` where every field is a string (`{ name, tips, sets, reps, rest }`), because number fields are text until parsed. On Save, the drafts map to a `PlanInput` (`Number`-parsed values, trimmed strings) and `createPlan` is called; the existing service `validatePlanInput` remains the single source of validation, and its thrown `Error` message is shown via `Alert.alert`. The only screen-side check: saving with zero exercises is rejected with an alert ("Add at least one exercise") before the service call.
- **Why:** Keeping numeric input as strings makes editing natural (no fighting `Number("")` during typing) and keeps the screen thin — the service owns the rules, per the service/view layering contract. The zero-exercise rule is a UI-side guard: a plan with no exercises has no trackable content, and the service does not reject it, so the screen must. Alert-based errors match the home screen's established pattern; inline field errors would be a larger UI effort for no contract gain.

### 3. Drag-to-reorder: always-mounted rows, handle gesture, dwell-commit swap
- **Choice:** Every row is always mounted in the list and always carries its drag gesture, attached to the drag-handle glyph (a small padded box around the icon) so the text inputs stay touchable — a gesture view makes its children untouchable, so the gesture cannot wrap the whole card. While dragged, the card follows the finger via an animated `translateY` (`react-native-reanimated` `dragOffset` shared value, set on the UI thread in `onUpdate`), **clamped** so it cannot travel above the first row or below the last; the slot it vacates reads as the hole in the list, and a `zIndex` on the dragged row makes the card paint above the rows it crosses. Rows report their measured heights to the screen (`onLayout`); the screen computes slot tops from them (accumulated heights + list gap), so the math holds with variable-height rows.
  - The screen keeps one concurrent drag (`dragIndex`) plus two slots: `pendingSlot` (the slot the card's center is nearest to right now, updated live) and `committedSlot` (the slot the other rows have slid to make room, updated only after the dwell). While the card moves, `pendingSlot` and the settle target (`dragSettleOffset`, a shared value the dragged row reads on release) are updated every frame the card crosses into a new slot, and a `DWELL_MS` (400 ms) dwell timer is (re)started. **The other rows do not move while the card is moving.** Only when the dwell fires do the other rows animate (spring, 250 ms) into the arrangement where the dragged card sits at `committedSlot` — filling the hole the card left and opening a hole where the card rests.
  - On release the card springs (250 ms) from the finger position into the hole for `pendingSlot` (the settle offset). Only **after that spring completes** is the `exercises` array reordered and a `reorderToken` bumped, so every row snaps its offset to 0 in the same frame the DOM layout moves — nothing ever jumps, and the card never teleports to its final slot before the settle animation plays.
  - Add/remove is frozen while a drag is in flight. If released before the dwell commits, the card still settles into its `pendingSlot` and the list reorders to it — the reorder always reflects where the card was resting at release.
- **Why:** React Native has no built-in reorderable list; the gesture-handler + reanimated pattern is the standard minimal approach using only already-installed packages. An early overlay variant failed: the in-list rows had no gesture (the gesture lived only on the overlay, which mounts after the drag has started, so a drag could never begin), and even a started drag would die because the overlay is a separate component instance that unmounts the in-flight pan. Keeping one always-mounted instance per row avoids both: the in-flight pan survives every re-render, and the hole is the row's own vacated layout slot, so no ghost element is needed. Measured heights instead of a fixed pitch keep the slot math exact once rows are auto-sized (decision 4). Clamping the card to the list bounds keeps the drag inside the visible list. Separating `pendingSlot` (drives the settle target, live) from `committedSlot` (drives the neighbour slide, after dwell) is what makes "the neighbours only move once I stop for X ms" hold: the card can keep tracking the finger while the list waits, and the neighbours slide only after the dwell.
- **Gesture/scroll interplay:** the pan activates only on vertical travel past a small threshold (10 pt), so accidental jitter and horizontal scrolling don't start a drag; once a drag is active, the list scroll is superseded for that gesture, which is the intended reorder interaction.
- **Worklet requirement:** the gesture hooks run their callbacks on the UI thread, so Reanimated rejects any handler that is not a worklet (`[Reanimated] Passed handlers that are not worklets`). The three callbacks (`onActivate`, `onUpdate`, `onDeactivate`) therefore carry the `"worklet"` directive (compiled by the `react-native-worklets` Babel plugin that `babel-preset-expo` registers automatically), and every React state update is scheduled back to the JS thread with `runOnJS`. The same plugin also auto-workletizes the `withSpring` completion callback, so it runs on the UI thread too — calling a plain JS function (like the screen's `onDropCommit`) from it throws `[Worklets] Tried to synchronously call a Remote Function`; the hop uses `runOnJS`. Worklet edits require a full app reload (fast refresh can keep a stale worklet bundle running).

### 4. Auto-sized cards: single-line fields, multiline tips at the bottom
- **Choice:** Every exercise row is an auto-sized card: name + tips on one line pair (single-line `TextInput`s), sets / reps / rest as three labeled numeric `TextInput`s (`keyboardType="numeric"`) on a second line, with the drag handle and a delete icon button. Neither the card nor the inputs carry a fixed height — native text fields have platform-specific intrinsic heights (font line height + built-in padding), and a fixed height smaller than that truncates the text and adds a vertical scrollbar — so the card's height follows its content, including wrapped tips. The drag computation uses the measured row heights reported through `onMeasured` instead of a constant pitch, which is exactly what keeps the slot math exact as the card grows. The plan title input follows the same rule and is placeholder-only ("Plan name"), with no label of its own. The tips field sits at the bottom of the card and is multiline.
- **Why:** Auto-sizing is what keeps every field fully visible on both platforms without clipping, and the measured-height slot math is exact for any content size — it also leaves the door open for multiline tips later without touching the drag model. One compact card per exercise keeps the list scannable — the Material "list with reorderable items" pattern. Alternative: fixed-height cards with a constant pitch — rejected; a fixed card height is what truncated the inputs in the first place.

### 5. Material styling with the existing theme primitives
- **Choice:** App bar: back arrow (default) + explicit title "New plan", set via `options={{ title: "New plan" }}` on the existing `Stack.Screen name="workouts/create"` in `src/app/_layout.tsx`. Save: a Material filled button at the bottom of the scroll ("Save plan") in the app's existing button language (rounded 12, `#3c87f7` background, white semibold label — the same visual family as the home empty-state create button). Fields: a small `textSecondary` label above each `TextInput`; inputs use theme `text` color on `backgroundElement` surfaces. Row cards and list container follow `PlanCard` styling (rounded 12, `Spacing` scale, `ThemedView type="backgroundElement"`). Add-exercise: an outlined-style button ("Add exercise") below the list. Icons from `expo-symbols` (delete/trash, drag glyph) with `accessibilityLabel`s.
- **Why:** Consistent with the Material app bar the app already uses and with the home screen's buttons; `expo-router`'s `Stack` header provides the back navigation for free. The save button lives in the screen (it carries the screen's state), so it is a bottom filled button rather than a `headerRight` text action — wiring a stateful action into the stateless layout would be less simple. Dark mode comes free from `ThemedView`/`ThemedText`/`useTheme`.

### 6. Save flow and navigation
- **Choice:** On Save: build the `PlanInput`, call `createPlan`; on success `router.back()`; on `Error` show `Alert.alert("Could not save plan", message)`. No success toast — the home screen's `useFocusEffect` refetch shows the new card, which is the visible confirmation.
- **Why:** The create screen is only reachable from the home screen (app bar "+" and empty-state button), so `router.back()` always returns home, where the existing focus refetch displays the new plan card (active chain roots appear in the MRU list). This matches the "New plan appears on home" spec scenario with zero extra plumbing.

## Risks / Trade-offs

- [Drag gesture vs. list scroll] → Activation threshold keeps ordinary scrolling unaffected; an engaged drag intentionally takes over the gesture, which is the reorder interaction.
- [Mid-drag swap state] → `pendingSlot` (live, drives the settle target) and `committedSlot` (after dwell, drives the neighbour slide) are separate; the reorder always uses `pendingSlot` at release, so the card's settle target and the final DOM position always agree. All movement is transform-based against the measured slot tops, so a mid-drag commit can never desync layout from animation.
- [Settle before reorder] → The `exercises` array is only reordered after the card's settle spring completes (not at release), so the card animates into the hole first and the DOM reorder lands on the same position with offsets snapped to 0 — no jump, no early teleport.
- [Measured heights vs. one-frame staleness] → Heights are state updated from `onLayout`; a list change (add/remove) resets them, so for at most a frame the slot math is approximate — a drag cannot meaningfully start in that window, and the next measurement corrects it.
- [Handle-only drag gesture] → The drag target is the small handle box around the glyph rather than the whole card, because a gesture view makes its children untouchable and the text inputs must stay editable. Recorded as a deliberate trade-off.
- [Auto-sized rows keep the drag math on measurements] → No clipping risk from fixed heights; the cost is per-row layout measurement, which is negligible for a handful of rows.
- [Multiline tips change row height while typing] → Heights are re-measured on every content change and the slot math uses the fresh values; a drag is impossible while typing (the gesture owns the touch), so a mid-drag height change cannot occur.
- [Alert-based validation errors] → Less refined than inline field errors, but consistent with the app's existing pattern and zero extra UI state; the service messages already name the offending field.
- [Component reuse by the edit screen is forward-looking] → The edit change may adjust `ExerciseRow` props; that is acceptable drift, and this change does not implement the edit screen.

## Migration Plan

1. Add `src/components/exercise-row.tsx` (presentational row: fields, drag glyph, delete icon; props-driven).
2. Rewrite `src/app/workouts/create.tsx`: form state (`title` + `DraftExercise[]` starting with one blank row), add/remove handlers, drag wiring (one concurrent drag, commit on release), Save handler calling `createPlan` with `Alert` error surfacing and `router.back()` on success, bottom "Save plan" button.
3. One-line update in `src/app/_layout.tsx`: `options={{ title: "New plan" }}` on the `workouts/create` `Stack.Screen`.
4. Verify: `npx tsc --noEmit` and `npx expo lint`, then a manual pass on a dev build — open create from the app bar "+"; add two exercises, drag-reorder, save and confirm the card appears on home in the dragged order; reject paths (blank title, sets "0", empty list) show alerts and create nothing; back without saving loses nothing; dark mode renders.
- **Rollback:** revert the three files; no service, DB, or schema changes exist, so nothing else needs restoring.

## Open Questions

- None blocking: the remaining choices (alert UI, multiline tips at the card bottom, bottom save button) are recorded in Decisions and do not affect the spec.
