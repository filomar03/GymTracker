## MODIFIED Requirements

### Requirement: Block advances when a set's timer is over
When a set's rest timer reaches zero and rings, the block of its exercise SHALL show that set, sliding to it from whichever set it was showing, so its stop control is visible. When the alarm stops (finished), when the timer is skipped, or when it ended while the app was away, the block SHALL slide to the set after it, whichever set it was showing. On the last set the block SHALL show that last set. It SHALL NOT slide on while the timer is running or ringing.

#### Scenario: Skip moves to the next set
- **WHEN** the block shows "Set 1 / 3" and the user skips its timer
- **THEN** set 1 is recorded and read-only and the block slides to "Set 2 / 3"

#### Scenario: Ringing waits for stop
- **WHEN** the timer of the shown set reaches zero and rings
- **THEN** the block stays on that set, read-only, until the user presses stop, then slides to the next set

#### Scenario: Last set stays
- **WHEN** the block shows the last set and its timer finishes
- **THEN** the block stays on the last set

#### Scenario: Viewing another set
- **WHEN** set 1's timer is running and the user steps to set 3, then set 1's timer reaches zero and rings
- **THEN** the block slides to set 1 with its stop control visible, and once the alarm is stopped it slides to set 2

## ADDED Requirements

### Requirement: The screen follows the exercise to work on
The tracking screen SHALL bring an exercise into view at two moments:
- When a timer reaches zero and rings: that timer's own exercise.
- When a timer is consumed and its block slides on (its alarm stopped, or the timer skipped):
  - If the consumed set was not the exercise's last, that exercise.
  - If it was the last, the next exercise in plan order with at least one unconsumed timer.
  - If no later exercise has one, the exercise itself; earlier exercises are never chosen.

When the exercise chosen this way is a different exercise, its block SHALL also slide to its first set with an unconsumed timer, whichever set it was showing.

#### Scenario: Next set of the same exercise
- **WHEN** the user skips set 1 of Bench (3 sets) after scrolling Bench partly off screen
- **THEN** the screen scrolls so Bench is in view

#### Scenario: Last set moves to the next unfinished exercise
- **WHEN** plan order is Bench, Row, Squat, Row is fully recorded, and Bench's last timer is skipped
- **THEN** the screen brings Squat into view

#### Scenario: Next exercise opens on its first open set
- **WHEN** Row's set 1 is recorded and its block was left showing set 3, and Bench's last timer rings and its alarm is stopped (or Bench's last timer is skipped)
- **THEN** the screen brings Row into view and Row's block shows set 2

#### Scenario: No later unfinished exercise
- **WHEN** Squat is the last exercise and its last timer is skipped while Bench still has open sets
- **THEN** the screen brings Squat into view, not Bench

#### Scenario: Ringing brings its exercise into view, stop moves on
- **WHEN** the user has scrolled Bench out of view and Bench's last timer reaches zero and rings, with Row still unfinished
- **THEN** the screen brings Bench into view with its ringing set shown, and once the alarm is stopped it brings Row into view

### Requirement: Bringing an exercise into view
Bringing an exercise into view SHALL scroll only when its card is not fully visible in the scrolling area. It SHALL then scroll, animated, so the card is centred in that area. A card taller than the area SHALL be aligned to the area's top. The scroll SHALL stay within the content's bounds.

#### Scenario: Already visible
- **WHEN** the card to bring into view is fully visible
- **THEN** the screen does not scroll

#### Scenario: Below the visible area
- **WHEN** the card lies partly or wholly below the visible area
- **THEN** the screen scrolls so the card's centre is at the centre of the visible area, or as close as the content allows

### Requirement: Opening the tracking screen shows the current exercise
When the tracking screen is opened or returned to, it SHALL bring into view the first exercise in plan order with at least one unconsumed timer. It SHALL NOT scroll when every timer is consumed, or when that exercise is already fully visible.

#### Scenario: Resume an interleaved session
- **WHEN** Bench and Row are fully recorded and the user resumes a session whose third exercise, Squat, is below the visible area
- **THEN** the screen scrolls to bring Squat into view

#### Scenario: Fresh session
- **WHEN** a session is opened with nothing recorded and the first exercise visible
- **THEN** the screen does not scroll
