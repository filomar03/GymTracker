## MODIFIED Requirements

### Requirement: Create screen form
The plan creation screen SHALL present a title field and an editable exercise list in which each exercise has fields for name, tips, slider step, sets, reps, and rest. The screen SHALL provide a control to add an exercise and a control to remove an individual exercise, and SHALL start with one empty exercise row. An exercise row's slider step SHALL start at 0.5. When the exercise name, once committed, matches (by trimmed name) an exercise that already exists, the slider step field SHALL be filled with that exercise's stored slider step, unless the user has typed a value in that field; a name that matches no existing exercise SHALL leave the field unchanged.

#### Scenario: Screen starts with one empty exercise
- **WHEN** the create screen is opened
- **THEN** it shows a blank title field and exactly one empty exercise row whose slider step shows 0.5

#### Scenario: Exercises can be added and removed
- **WHEN** the user taps the add-exercise control and then removes one row
- **THEN** the list reflects both changes, with the remaining rows keeping their fields and their relative order

#### Scenario: New exercise keeps the default step
- **WHEN** the user enters a name no exercise has and leaves the name field
- **THEN** the slider step field still shows 0.5 and can be edited

#### Scenario: Existing exercise prefills its step
- **WHEN** an exercise "Squat" is stored with slider step 2.5 and the user enters "Squat" in a row and leaves the name field
- **THEN** that row's slider step field shows 2.5

#### Scenario: A typed step is not overwritten
- **WHEN** the user has typed 1 in a row's slider step field and then commits a name matching an exercise stored with step 2.5
- **THEN** the field still shows 1

### Requirement: Edit screen form
The plan edit screen SHALL load the plan identified by the route and present the same form as the create screen — a title field and an editable exercise list with name, tips, slider step, sets, reps, and rest per exercise, add and remove controls, and drag reordering — prefilled with the plan's current title and exercises in their stored order, each exercise's slider step prefilled from its stored value.

#### Scenario: Form is prefilled
- **WHEN** the user opens the edit screen for an active plan
- **THEN** the title field shows the plan's title and the list shows its exercises in order with their name, tips, slider step, sets, reps, and rest

#### Scenario: Exercises can be reordered by dragging
- **WHEN** the user drags an exercise to another position in the edit screen's list
- **THEN** the exercise appears at the dropped position and the other exercises shift accordingly

### Requirement: Create screen input validation
Saving SHALL be rejected with a visible message and no plan persisted when the title is blank, an exercise has a blank name, sets or reps are not a positive integer, rest is negative, or the slider step is not a number greater than 0. The create screen SHALL require at least one exercise before saving.

#### Scenario: Blank title is rejected
- **WHEN** the user saves with a blank title
- **THEN** no plan is created and the user sees a message that the plan needs a title

#### Scenario: Invalid exercise values are rejected
- **WHEN** the user saves with an exercise whose sets are not a positive integer
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Invalid slider step is rejected
- **WHEN** the user saves with an exercise whose slider step is blank, not a number, or 0 or less
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Empty exercise list is rejected
- **WHEN** the user saves with no exercises in the list
- **THEN** no plan is created and the user is told that at least one exercise is required
