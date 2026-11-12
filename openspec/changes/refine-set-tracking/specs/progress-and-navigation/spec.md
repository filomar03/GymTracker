## MODIFIED Requirements

### Requirement: Replay view
The Replay view SHALL list the session's exercises in plan order as read-only cards. Each card SHALL show the exercise name, one line per set with the recorded reps and the weight in kg (up to 3 decimals, 0 shown as "0 kg"), and, at the bottom of the card, the recorded feedback when there is any. A set recorded with 0 reps is a skipped set: its line SHALL read "Skipped" after the set number, with no reps and no weight. Edit mode SHALL still show its reps and weight fields, so it can be corrected. The view SHALL work for sessions of archived plan versions.

#### Scenario: Recorded values shown
- **WHEN** a session whose exercise has two sets recorded as 8 reps at 60 and 6 reps at 62.5 is opened
- **THEN** the exercise card lists "Set 1" with 8 reps and "60 kg", and "Set 2" with 6 reps and "62.5 kg"

#### Scenario: Zero weight
- **WHEN** a set of the session has a weight of 0 and at least 1 rep
- **THEN** its weight is shown as "0 kg"

#### Scenario: Feedback shown
- **WHEN** an exercise of the session has feedback
- **THEN** the feedback text is shown at the bottom of its card, below the sets, and nothing is shown there when it has none

#### Scenario: Skipped set
- **WHEN** a set of the session was recorded with 0 reps at 60, for example because the session was completed before its timer was consumed
- **THEN** its line reads "Set 2 · Skipped", and neither "0 reps" nor "60 kg" is shown for it

#### Scenario: Skipped set can be corrected
- **WHEN** the user taps Edit on a session with a skipped set, sets its reps to 6 and saves
- **THEN** the set's line shows 6 reps and its weight, no longer "Skipped"
