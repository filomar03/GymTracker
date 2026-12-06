# Design

## Context

- `TrackingSetRow` renders `WeightSlider` with `trackColor={theme.textSecondary}` and `disabled={readOnly}` (`src/components/tracking-set-row.tsx`).
- `WeightSlider` passes `@react-native-community/slider` 5.2.1 a fixed `minimumTrackTintColor={Accent}` and `thumbTintColor={Accent}`, plus `thumbSize={SLIDER_THUMB_SIZE}` (32 dp) and `disabled`.
- With an explicit tint, the native control applies that colour whatever its enabled state, so the platform's disabled greying never shows. The enlarged thumb therefore stays Accent on a completed set.
- Other read-only cues on the row: the step buttons dim (opacity 0.4), and the weight label drops `weightTappable` (Accent). The finished-timer badges use `Success`. The feedback field locks to `theme.textSecondary`.
- The Jest slider mock (`test/mocks/slider.tsx`) is a host `View` that keeps every prop, so tests can read the tint props directly.

## Goals / Non-Goals

**Goals:**
- Thumb and filled track in `theme.textSecondary` while disabled, and Accent while enabled.

**Non-Goals:**
- Changing the unfilled track, the thumb size, the touch area or the drag behaviour.
- Changing the other sliders, or adding a new "disabled" theme token.

## Decisions

1. **Tint from `disabled` inside `WeightSlider`.** `const tint = disabled ? trackColor : Accent` is applied to both `thumbTintColor` and `minimumTrackTintColor`. `trackColor` is already `theme.textSecondary` from the row, so no new prop or token is needed and it follows light and dark themes. Android draws the unfilled track with its own reduced alpha, so a full-strength secondary filled part still reads as distinct from the unfilled part.
   - Alternative: opacity 0.4 on the wrapper, as the step buttons do. Rejected: it would also fade the unfilled track, which is already faint, so the thumb's position would become hard to read.
   - Alternative: rely on the native disabled look by not setting the tint when disabled. Rejected: the result depends on the platform, and with the custom `thumbSize` there's no guarantee of a disabled state at all.
2. **Spec text.** R-CMP-SLIDER in `guidelines/SPEC-LLM-v2.md` gets: "While read-only, the thumb and filled track are drawn in the secondary text colour (Accent while editable); the thumb keeps its size and position."

## Risks / Trade-offs

- [Native caching of tint] If the native control didn't pick up a tint change on an existing instance, a set that completes while shown would keep its blue. → The tint props are plain native props that the library re-applies on update. The emulator check (task 2.2) covers the live transition.
