# progress-and-navigation Specification

## Purpose

Defines the app's screens and navigation as implemented: plan creation, edit and view (including reactivation of archived plans), and, as they are built, the progress calendar, day and session detail screens. The normative product spec is `guidelines/SPEC-LLM.md`.

## Requirements

### Requirement: Create screen form
The plan creation screen SHALL present a title field and an editable exercise list in which each exercise has fields for name, tips, sets, reps, and rest. The screen SHALL provide a control to add an exercise and a control to remove an individual exercise, and SHALL start with one empty exercise row.

#### Scenario: Screen starts with one empty exercise
- **WHEN** the create screen is opened
- **THEN** it shows a blank title field and exactly one empty exercise row

#### Scenario: Exercises can be added and removed
- **WHEN** the user taps the add-exercise control and then removes one row
- **THEN** the list reflects both changes, with the remaining rows keeping their fields and their relative order

### Requirement: Create screen drag reordering
An exercise row in the create screen SHALL be movable by dragging to any other position in the list, and the order of the list at save time SHALL be the exercise order of the saved plan.

#### Scenario: Dragging moves an exercise
- **WHEN** the user drags an exercise to another position in the list
- **THEN** the exercise appears at the dropped position and the other exercises shift accordingly

#### Scenario: Saved plan keeps the dragged order
- **WHEN** the user reorders the exercises by dragging and saves the plan
- **THEN** the saved plan's exercises are in the order displayed at save time

### Requirement: Create screen save
Saving from the create screen SHALL persist a new plan as an active chain root with the entered title and the exercise list in the displayed order, SHALL return the user to the home screen, and the new plan's card SHALL appear on it.

#### Scenario: Saving creates the plan on home
- **WHEN** the user enters a title and at least one exercise and saves
- **THEN** the plan is persisted as an active chain root, the home screen is shown, and the new plan's card appears in the list

### Requirement: Create screen input validation
Saving SHALL be rejected with a visible message and no plan persisted when the title is blank, an exercise has a blank name, sets or reps are not a positive integer, or rest is negative. The create screen SHALL require at least one exercise before saving.

#### Scenario: Blank title is rejected
- **WHEN** the user saves with a blank title
- **THEN** no plan is created and the user sees a message that the plan needs a title

#### Scenario: Invalid exercise values are rejected
- **WHEN** the user saves with an exercise whose sets are not a positive integer
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Empty exercise list is rejected
- **WHEN** the user saves with no exercises in the list
- **THEN** no plan is created and the user is told that at least one exercise is required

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

### Requirement: View screen content
The plan view screen SHALL load the plan identified by the route and show, read-only, the plan title, a link under the title to the plan's parent when the plan has one (whether the parent is active or archived), and one exercise block per exercise in the plan's order. Each block SHALL show the exercise name, tips (when present), sets, reps, and rest. Any plan version, active or archived, SHALL be viewable. When no plan exists for the route, the screen SHALL show a not-found message.

#### Scenario: Plan content is shown in order
- **WHEN** the user opens the view screen for a plan with three exercises
- **THEN** the title and three exercise blocks are shown in the plan's order, each with name, tips, sets, reps, and rest, and no field is editable

#### Scenario: Parent link navigates to the parent
- **WHEN** the viewed plan has a parent and the user taps the link under the title
- **THEN** the parent plan's view screen is shown, even if the parent is archived

#### Scenario: Root plan has no parent link
- **WHEN** the viewed plan has no parent
- **THEN** no parent link is shown

#### Scenario: Missing plan
- **WHEN** the view route is opened for a plan that does not exist
- **THEN** a message says the plan was not found

### Requirement: View screen reactivation
When the viewed plan is archived, the view screen SHALL offer a reactivate control for that plan. Using it SHALL ask the user to confirm; on confirmation the viewed plan SHALL be reactivated (a clone of it becomes the chain's active tail) and the user SHALL be returned to the previous screen. Cancelling SHALL change nothing. When the viewed plan is active, no reactivate control SHALL be shown, regardless of its parent.

#### Scenario: Reactivating the viewed archived plan
- **WHEN** the viewed plan is archived and the user uses the reactivate control and confirms
- **THEN** a clone of the viewed plan becomes the active plan of the chain, the previous screen is shown, and the home screen lists the clone instead of the former active plan

#### Scenario: Cancelling reactivation
- **WHEN** the user uses the reactivate control and cancels the confirmation
- **THEN** no plan is created or hidden

#### Scenario: No control on an active plan
- **WHEN** the viewed plan is active, whether or not its parent is archived
- **THEN** no reactivate control is shown
