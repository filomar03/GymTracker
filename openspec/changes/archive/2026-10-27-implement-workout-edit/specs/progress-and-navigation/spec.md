# Spec Delta

## ADDED Requirements

### Requirement: Edit screen form
The plan edit screen SHALL load the plan identified by the route and present the same form as the create screen — a title field and an editable exercise list with name, tips, sets, reps, and rest per exercise, add and remove controls, and drag reordering — prefilled with the plan's current title and exercises in their stored order.

#### Scenario: Form is prefilled
- **WHEN** the user opens the edit screen for an active plan
- **THEN** the title field shows the plan's title and the list shows its exercises in order with their name, tips, sets, reps, and rest

#### Scenario: Exercises can be reordered by dragging
- **WHEN** the user drags an exercise to another position in the edit screen's list
- **THEN** the exercise appears at the dropped position and the other exercises shift accordingly

### Requirement: Edit screen save
Saving from the edit screen SHALL apply the edited title and exercise list (in displayed order) to the plan per the modify-as-clone rule and SHALL then return the user to the previous screen. When the exercise list changed, the saved plan is a clone that becomes the active tail and the original is hidden; when only the title changed, the plan is updated in place with no clone.

#### Scenario: Exercise change saves as a clone
- **WHEN** the user changes the exercises or their order and saves
- **THEN** a clone with the edited list is the active plan, the original is hidden, and the home screen shows the clone

#### Scenario: Title-only change saves in place
- **WHEN** the user changes only the title and saves
- **THEN** the same plan keeps its identity with the new title and no clone is created

### Requirement: Edit screen validation and availability
Saving from the edit screen SHALL be rejected with a visible message and no change persisted under the same rules as the create screen (blank title, blank exercise name, non-positive-integer sets or reps, negative rest, empty exercise list). A plan that does not exist or is not the active tail SHALL NOT be editable: the screen SHALL show a message instead of the form.

#### Scenario: Invalid values are rejected
- **WHEN** the user clears the title and saves
- **THEN** the plan is unchanged and the user sees a message that the plan needs a title

#### Scenario: Archived plan is not editable
- **WHEN** the edit route is opened for a plan that is archived or missing
- **THEN** a message says the plan cannot be edited and no form is shown
