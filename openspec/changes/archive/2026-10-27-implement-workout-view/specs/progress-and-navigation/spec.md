# Spec Delta

## ADDED Requirements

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
