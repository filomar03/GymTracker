# Spec Delta

## MODIFIED Requirements

### Requirement: Create screen form
The plan creation screen SHALL present a title field and an editable exercise list in which each exercise has fields for name, tips, slider step, sets, reps, RIR, and rest. The screen SHALL provide a control to add an exercise and a control to remove an individual exercise, and SHALL start with one empty exercise row. An exercise row's slider step SHALL start at 0.5 and its RIR field SHALL start empty. When the exercise name, once committed, matches (by trimmed name) an exercise that already exists, the slider step field SHALL be filled with that exercise's stored slider step, unless the user has typed a value in that field; a name that matches no existing exercise SHALL leave the field unchanged.

#### Scenario: Screen starts with one empty exercise
- **WHEN** the create screen is opened
- **THEN** it shows a blank title field and exactly one empty exercise row whose slider step shows 0.5 and whose RIR field is empty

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

#### Scenario: RIR is saved with the exercise
- **WHEN** the user enters 1 in a row's RIR field and saves a valid plan
- **THEN** the saved plan's exercise has RIR target 1

#### Scenario: RIR is not prefilled from another plan
- **WHEN** an exercise "Squat" exists in another plan with RIR 3 and the user commits "Squat" in a new row
- **THEN** the row's RIR field stays as it was

### Requirement: Create screen input validation
Saving SHALL be rejected with a visible message and no plan persisted when the title is blank, an exercise has a blank name, sets or reps are not a positive integer, RIR is blank or not an integer from 0 to 5, rest is negative, or the slider step is not a number greater than 0. The create screen SHALL require at least one exercise before saving.

#### Scenario: Blank title is rejected
- **WHEN** the user saves with a blank title
- **THEN** no plan is created and the user sees a message that the plan needs a title

#### Scenario: Invalid exercise values are rejected
- **WHEN** the user saves with an exercise whose sets are not a positive integer
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Invalid RIR is rejected
- **WHEN** the user saves with an exercise whose RIR field is blank, not a number, 1.5, -1 or 6
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Invalid slider step is rejected
- **WHEN** the user saves with an exercise whose slider step is blank, not a number, or 0 or less
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Empty exercise list is rejected
- **WHEN** the user saves with no exercises in the list
- **THEN** no plan is created and the user is told that at least one exercise is required

### Requirement: Edit screen form
The plan edit screen SHALL load the plan identified by the route and present the same form as the create screen — a title field and an editable exercise list with name, tips, slider step, sets, reps, RIR, and rest per exercise, add and remove controls, and drag reordering — prefilled with the plan's current title and exercises in their stored order, each exercise's slider step prefilled from its stored value and its RIR from the plan's RIR target.

#### Scenario: Form is prefilled
- **WHEN** the user opens the edit screen for an active plan
- **THEN** the title field shows the plan's title and the list shows its exercises in order with their name, tips, slider step, sets, reps, RIR, and rest

#### Scenario: Exercises can be reordered by dragging
- **WHEN** the user drags an exercise to another position in the edit screen's list
- **THEN** the exercise appears at the dropped position and the other exercises shift accordingly

#### Scenario: RIR change saves a new version
- **WHEN** the user changes only one exercise's RIR from 2 to 1 and saves
- **THEN** a clone with RIR 1 is the active plan, the original is hidden, and the home screen shows the clone

### Requirement: Edit screen validation and availability
Saving from the edit screen SHALL be rejected with a visible message and no change persisted under the same rules as the create screen (blank title, blank exercise name, non-positive-integer sets or reps, RIR blank or not an integer from 0 to 5, negative rest, empty exercise list). A plan that does not exist or is not the active tail SHALL NOT be editable: the screen SHALL show a message instead of the form.

#### Scenario: Invalid values are rejected
- **WHEN** the user clears the title and saves
- **THEN** the plan is unchanged and the user sees a message that the plan needs a title

#### Scenario: Cleared RIR is rejected
- **WHEN** the user clears an exercise's RIR field and saves
- **THEN** the plan is unchanged, no clone is created, and the user sees a message naming that exercise's problem

#### Scenario: Archived plan is not editable
- **WHEN** the edit route is opened for a plan that is archived or missing
- **THEN** a message says the plan cannot be edited and no form is shown

### Requirement: View screen content
The plan view screen SHALL load the plan identified by the route and show, read-only, the plan title, a link under the title to the plan's parent when the plan has one (whether the parent is active or archived), and one exercise block per exercise in the plan's order. Each block SHALL show the exercise name, tips (when present), and the line "<n> sets · <n> reps · RIR <n> · rest <n> s" ("1 set" and "1 rep" in the singular). Any plan version, active or archived, SHALL be viewable. When no plan exists for the route, the screen SHALL show a not-found message.

#### Scenario: Plan content is shown in order
- **WHEN** the user opens the view screen for a plan with three exercises
- **THEN** the title and three exercise blocks are shown in the plan's order, each with name, tips, sets, reps, RIR, and rest, and no field is editable

#### Scenario: Prescription line includes the RIR target
- **WHEN** an exercise has 3 sets of 8 reps, RIR 2 and 90 s rest
- **THEN** its block reads "3 sets · 8 reps · RIR 2 · rest 90 s"

#### Scenario: Archived version shows its own target
- **WHEN** the user views an archived version whose exercise had RIR 2 before a later version changed it to 1
- **THEN** the archived version's block shows "RIR 2"

#### Scenario: Parent link navigates to the parent
- **WHEN** the viewed plan has a parent and the user taps the link under the title
- **THEN** the parent plan's view screen is shown, even if the parent is archived

#### Scenario: Root plan has no parent link
- **WHEN** the viewed plan has no parent
- **THEN** no parent link is shown

#### Scenario: Missing plan
- **WHEN** the view route is opened for a plan that does not exist
- **THEN** a message says the plan was not found
