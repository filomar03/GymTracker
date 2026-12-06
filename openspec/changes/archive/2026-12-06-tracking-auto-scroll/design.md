# Design

## Context

See proposal.md for the motivation, and `specs/session-tracking/spec.md` and `specs/app-foundation/spec.md` for the behaviour. This section covers only the code the approach depends on.

- **The tracking screen** (`src/app/workouts/tracking/[planId].tsx`) is a plain `ScrollView`: a `TrackingHeader`, then one `TrackingExercise` card per exercise as direct children of the content container. A sticky `ActionFooter` (Complete) sits outside the scroll view. It has no ref, no scroll tracking and no keyboard handling.
- **The slide** is decided in `advanceTimers` (`src/hooks/use-tracking-session.ts`). It moves exercise `e` from set `i` to `i + 1` only when `i` is the **shown** set and its timer went from not over to done or skipped. It is called on:
  - Skip.
  - Stopping the alarm, through the Stop button, volume-down, the app leaving the foreground, or the screen losing focus.
  - Expiry while away, through `finishExpired(true)` in `load`.
- **Reaching zero live:** this happens in `finishExpired(false)`, from the tick interval. It turns the running timer `ringing` and records the set, but moves no block today. So a ringing set the user stepped away from shows no Stop button, a known limitation in SPEC-LLM-v2 §3.6.
- **The other helpers:** `firstOpenSet` picks a block's opening set, and `exerciseDone` (from `refine-set-tracking`) tells whether every timer of an exercise is consumed.
- **The library checked:** `react-native-keyboard-controller` 1.23.0 was inspected. `npx expo install` installed 1.22.7, the SDK-58 version, which has the same ref handling and Jest mock. Its peer is `react-native-reanimated >= 3`, and the app has 4.7.1.
  - `KeyboardAwareScrollView` is a `forwardRef`, and its `useImperativeHandle` returns the underlying `ScrollView` instance, extended with `assureFocusedInputVisible`. So `ref.current.scrollTo` works.
  - It renders a `Reanimated.ScrollView` and passes the remaining ScrollView props through (`onScroll`, `onLayout`, `scrollEventThrottle`, `contentContainerStyle`).
  - The default `mode="insets"` extends the scrollable range while the keyboard is open, without changing the layout. That is the short-content case.
  - The package ships `react-native-keyboard-controller/jest`, which maps `KeyboardAwareScrollView` to `ScrollView` and `KeyboardProvider` to a pass-through.
- **The app** already runs a development build (the local `volume-key` module). Android is edge-to-edge on SDK 58, and `app.json` sets no `softwareKeyboardLayoutMode`.
- **The other screens with text fields:**
  - `src/components/plan-form.tsx` (Create and Edit) is a plain `ScrollView` holding the title and the `ExerciseRow`s, plus a sticky Save `ActionFooter`. The rows' fields are name, multiline tips, sets, reps, rest and step. Rows reorder by dragging a handle: a `GestureDetector` pan per row, with heights measured through `onLayout` for the slot maths (`use-reorder-drag.ts`).
  - `src/components/replay-view.tsx` is a plain `ScrollView` inside the session screen's horizontal `SwipePager`. In Edit mode it holds the reps, weight and feedback fields and the date fields.
  - Neither has any keyboard handling. No other screen has text fields: home, view, Progress and day are read-only, and the pickers are steppers.

## Goals / Non-Goals

**Goals:**
- Keep target choice and offset maths pure and unit-tested (`src/utils/`). The screen only measures and calls `scrollTo`.
- Leave keyboard avoidance entirely to the library: no hand-written keyboard listeners.
- One keyboard-aware scroll view for every screen with text fields, so they behave alike.

**Non-Goals:**
- A keyboard toolbar or "next field" navigation.
- Scrolling when the user moves between sets with the arrows. Only consumption and opening scroll.

## Decisions

### D1. The slide no longer depends on the shown set

There are two steps:

- **On ringing:** in `finishExpired(false)` (live tick), for each timer `(e, i)` that just expired, set `shown[e] = i`, so the block shows the ringing set and its Stop button.
- **On stop or skip:** in `advanceTimers`, for each exercise `e`, find a timer `j` that went from not over to over (done or skipped). If there is one, set `shown[e] = min(j + 1, row.length - 1)`. Today's `i === shown[e]` condition is dropped. A ringing timer is not "over", so it moves on only at the stop (ringing → done).

During live tracking at most one timer runs, so at most one exercise moves. On load, silent expiries (`finishExpired(true)`) go straight to done without ringing. `load` sets `shownSets` from `firstOpenSet` before them, and the expiry then advances the same way. This is consistent with the "opens on the first open set" rule.

### D2. A focus request from the hook, kept separate from layout

The hook exposes `focusRequest: { exercise: number; seq: number } | null`. `seq` increments, so asking for the same exercise again still triggers. It is set in two places:

- **In `finishExpired(false)` (ringing):** the target is the ringing timer's own exercise `e`.
- **In `advanceTimers` (stop or skip):** for the consumed `(e, j)`, the target is `focusTarget(next, e, j)`. When `j` is not the last set, that is `e`. When it is the last, it is the first `k > e` with `!exerciseDone(next[k])`, else `e`. When the target `k` differs from `e`, the same update also sets `shown[k] = firstOpenSet(next[k])`, so the next exercise opens on its first unconsumed set, whichever set it was left on. Within the same exercise no extra step is needed: `j + 1` is already its first open set, since sets are recorded in order.
- **In `load`:** the target is `firstUnfinished(opened)`, the first `k` with `!exerciseDone(opened[k])`. With none there is no request.

The ringing and the stop requests are separate events with their own `seq`, so the screen applies them in order. The ringing one brings the ringing card into view. The stop one is usually a no-op for the same exercise (already visible), or moves to the next unfinished one.

- *Alternative:* scrolling inside the hook. Rejected because the hook knows nothing about layout. Keeping it a request lets the screen test drive both halves.

### D3. Offset maths in a pure helper

Add `src/utils/tracking-scroll.ts` with:

```
scrollOffsetFor(card: {y, height}, view: {offset, height}, contentHeight): number | null
  visible = card.y >= offset && card.y + card.height <= offset + view.height
  visible            -> null (no scroll)
  card taller than view -> target = card.y
  else               -> target = card.y + card.height/2 - view.height/2
  clamp(target, 0, max(0, contentHeight - view.height))
```

It sits alongside `focusTarget` and `firstUnfinished`, which take `Timers` and use `exerciseDone`.

### D4. The screen measures and scrolls

- **Swap the scroll view:** replace `ScrollView` with `KeyboardAwareScrollView`, keeping the `style`, `contentContainerStyle` and `keyboardShouldPersistTaps` props. Add `ref`, `bottomOffset={Spacing.six}` (64 dp between the caret and the keyboard, the "a little above"), `scrollEventThrottle={16}`, and `onScroll` storing `contentOffset.y` in a ref.
- **What it measures:**
  - `onLayout` stores the viewport height.
  - `onContentSizeChange` stores the content height.
  - Each `TrackingExercise` is wrapped in a `View` with an `onLayout` that stores `{ y, height }` per exercise. The wrappers are direct children of the content container, so `y` is relative to the content.
- **The effect:** an effect on `focusRequest.seq` reads the refs and calls `scrollOffsetFor`. When the result is not null, it calls `ref.current?.scrollTo({ y, animated: true })`.
- **Layout not ready yet:** on opening, the card layouts may not exist when the request arrives. The request is then kept pending, and the effect runs it again once a layout callback reports that card. A ref of the pending exercise is cleared after one scroll.
- *Alternative:* `measureLayout` on demand. Rejected because it is async per call and harder to drive in Jest. Layout events are the conventional way and are trivially fired in tests.

### D5. `KeyboardProvider` at the root, the Jest mock in setup

- `src/app/_layout.tsx` wraps the tree (inside `GestureHandlerRootView`) in `KeyboardProvider`.
- `test/setup/after-env.ts` adds `jest.mock("react-native-keyboard-controller", () => require("react-native-keyboard-controller/jest"))`.
- Install with `npx expo install react-native-keyboard-controller`, which picks the SDK-58-compatible version, then rebuild the development build (`npx expo run:android`). `npx expo-doctor` must stay clean.
- *Alternative:* `KeyboardAvoidingView` with padding plus our own focus scrolling. This is kept only as the fallback, now that the ref question is answered.

### D6. Spec and docs in the same change

Update `guidelines/SPEC-LLM-v2.md`:

- R-TRK-15:
  - A ringing timer's block shows its set.
  - Stop or skip slides to the next set, whichever set was shown.
- A new rule under §4.5, R-TRK-16 (auto-scroll):
  - The focus target on ringing, on stop or skip, and on opening.
  - The visible, centre, top and clamp rules.
- The keyboard rule is app-wide:
  - The focused field, or its caret, stays above the keyboard on every screen with text fields.
  - The scrollable area extends while the keyboard is open.
  - Sticky footers may be covered.

  It is first written as R-TRK-17, then generalised to a rule under §3 Mechanisms that R-TRK-17 points to.
- §3.6: drop the known limitation "a set whose alarm rings while the user views another set shows no Stop button".

`guidelines/db_schema` does not change.

### D7. One shared keyboard-aware scroll view

Add `src/components/keyboard-scroll-view.tsx`. It renders `KeyboardAwareScrollView` with `bottomOffset={Spacing.six}` and `keyboardShouldPersistTaps="handled"` fixed, forwards its ref (`KeyboardAwareScrollViewRef`), and passes every other ScrollView prop through.

- The tracking screen switches to it, keeping its ref, `onScroll`, `onLayout` and `onContentSizeChange`.
- `plan-form.tsx` and `replay-view.tsx` replace their `ScrollView` with it.
- Any future screen with text fields uses it.

Tests assert per screen that the shared component is rendered with the fixed offset, through the props the library's Jest mock passes on.

- *Alternative:* setting the props per screen. Rejected because the offset and tap handling would drift between screens, and "every input screen behaves the same" would be a convention instead of a component.

## Risks / Trade-offs

- **Ref timing.** The library builds its handle in `useImperativeHandle` from `scrollViewRef.current`, which can be `null` before mount, giving a handle without `scrollTo`. → Call `ref.current?.scrollTo?.(...)`. Scrolls only happen after layouts arrive, which is after mount, so this is a guard, not a code path.
- **Auto-scroll fighting the keyboard scroll.** A timer can end while the user types feedback. → Accepted. The focus scroll runs once, and the library re-asserts the focused input on the next keyboard or layout event. Feedback locks once an exercise is done (R-TRK-13), so the common case, the last set of the typed-in exercise, leaves the field anyway.
- **Card heights change when the carousel slides.** → Layouts are re-reported through `onLayout`, and the scroll uses the latest values when it runs.
- **Native rebuild.** Expo Go can't run the app after this change. → Already true because of `volume-key`. Tasks include the rebuild and a device check on the emulator and phone.
- **Jest cannot exercise the real keyboard behaviour.** → The keyboard requirement is verified on a device (a DV checklist entry). Jest covers the wiring: the component is used and `bottomOffset` is set.
- **The plan form's drag-to-reorder inside a Reanimated scroll view.** The library renders `Reanimated.ScrollView`, and the row handles use gesture-handler pans. → The reorder tests (UI-C04, C-F) must stay green, and a drag is checked on the emulator. If the scroll view steals the drag, pass `ScrollViewComponent` (the library's prop) as gesture-handler's `ScrollView`, or disable scrolling while a row is dragged.
- **Replay inside the horizontal swipe pager.** → The pager's swipe tests (UI-SD03, C-M01) must stay green, and a swipe is checked on the emulator.
- **Two requests in quick succession (ring, then stop).** → Each has its own `seq`, so the effect runs for both. The pending-layout guard handles a ring that arrives before the cards are measured.

## Migration Plan

No data change. Add the dependency and rebuild the development build. To roll back, revert the commit and rebuild.
