# Spec Delta

## ADDED Requirements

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
