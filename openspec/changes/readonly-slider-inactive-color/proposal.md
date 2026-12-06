# Proposal

## Why

Once a set is completed it's read-only (R-TRK-10), and its weight slider is disabled. Its enlarged thumb and its filled track still show the active Accent blue, though, so a finished set's slider looks just as usable as an open one. The other read-only controls on the row look inactive: the reps buttons are dimmed, and the weight label loses its tappable Accent colour. The slider should match them.

## What Changes

- A disabled (read-only) weight slider draws its thumb and its filled track in the theme's secondary text colour instead of Accent. The unfilled track stays as it is. The thumb keeps its size and position, so the stored weight is still readable at a glance.
- An editable slider is unchanged: Accent thumb and filled track.
- The colour follows the state live. A set that becomes completed while it's shown greys out at once, and one that is open again (for example after un-recording, if `remove-finished-set-on-hold` lands) turns Accent again.
- No behaviour change: a read-only slider already ignores drags and its native control is already disabled.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: a new requirement says a read-only weight slider looks inactive.

## Impact

- Code: `src/components/tracking-set-row.tsx` (`WeightSlider`'s `thumbTintColor` and `minimumTrackTintColor` depend on `disabled`).
- Tests: C-S07 in `__tests__/components/tracking-set-row.test.tsx` and its entry in `guidelines/test catalog`.
- Docs: R-CMP-SLIDER in `guidelines/SPEC-LLM-v2.md`. No database change.
