# Design

## Context

- `WeightSlider` renders `@react-native-community/slider` 5.2.1 inside a gesture-handler pan area (the native control takes no touches, `pointerEvents="none"`). Its props set the thumb size (32) and the track tints, but **not the track's thickness**: 5.2.1 has no such prop on Android, where the track is the platform `SeekBar`'s, about 2 dp.
- The native track runs `SLIDER_TRACK_INSET` in from each edge (16 dp on Android, half the thumb on iOS), and `sliderXOf(value, width, inset, range)` already gives the thumb's x for a value, matching the native control's steps (U-30).

## Goals / Non-Goals

**Goals:** a 6 dp rounded track whose filled part ends exactly under the thumb, in light and dark themes, editable and read-only.

**Non-Goals:** a custom thumb, a different slider library, or a change to the reps controls.

## Decisions

1. **Draw the track, keep the native thumb.** Two absolutely positioned `View`s behind the native slider, `Size.sliderTrack` (6) tall, `Radius.pill`, vertically centred: the full track from `inset` to `width - inset` in the track colour, and the filled part from `inset` to `sliderXOf(position, …)` in the tint. The native `minimumTrackTintColor` and `maximumTrackTintColor` become `transparent`, so only the thumb shows from the native control. Alternatives:
   - A patched native slider, or `trackImage` props: rejected, native work or iOS-only.
   - A fully custom slider: rejected, it would lose the native accessibility increments (DV-01) that report through `onValueChange`.
2. **Live position.** The filled part follows the value the row shows (the live value while sliding, as today), from the same `position` the native slider receives, so it can't drift from the thumb. The width comes from the existing `onLayout`.
3. **Colours unchanged.** Filled part: `Accent`, or `trackColor` (secondary text) when disabled; the rest: `trackColor` at the reduced opacity Android uses for its unfilled track, so the look matches today's, only thicker.

## Risks / Trade-offs

- [The drawn fill and the native thumb disagree by a pixel or two] → Both come from the same value and inset (U-30 already pins the mapping); the emulator check compares them at the ends and the middle.
- [The native track still shows through on some Android version] → `transparent` tints hide it; the device check confirms it.
