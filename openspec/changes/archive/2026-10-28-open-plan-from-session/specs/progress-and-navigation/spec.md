## MODIFIED Requirements

### Requirement: Session detail tabs
The session detail screen SHALL show the session's workout title and date and a top tab bar with exactly two views, Replay and Graphs. The workout title SHALL be presented as a link: tapping it SHALL open the view screen of the plan version the session belongs to, whether that version is active or archived. Replay SHALL be selected when the screen opens, and selecting a tab SHALL switch the content below it without leaving the screen. For an unknown session id the screen SHALL say the session was not found.

#### Scenario: Opens on Replay
- **WHEN** the user opens a session from the calendar or the day screen
- **THEN** the screen shows the workout title and date, a tab bar with "Replay" and "Graphs", and the Replay view selected

#### Scenario: Switching tabs
- **WHEN** the user selects the Graphs tab and then Replay again
- **THEN** the corresponding view is shown each time and the session being viewed does not change

#### Scenario: Unknown session
- **WHEN** the screen is opened for a session id that does not exist
- **THEN** a "Session not found" message is shown and no tab bar is needed

#### Scenario: Title opens the session's plan version
- **WHEN** the user taps the workout title of a session tracked on plan version P
- **THEN** the view screen of P is shown, with the Reactivate control when P is archived and without it when P is active; going back returns to the session

### Requirement: View screen reactivation
When the viewed plan is archived, the view screen SHALL offer a reactivate control for that plan. Using it SHALL ask the user to confirm, with a message that states the outcome: when the viewed plan has no child it is made active again, otherwise a copy of it becomes the active version. On confirmation the viewed plan SHALL be reactivated and the user SHALL be returned to the previous screen. Cancelling SHALL change nothing. When the viewed plan is active, no reactivate control SHALL be shown, regardless of its parent.

#### Scenario: Reactivating the viewed archived plan
- **WHEN** the viewed plan is archived, has a child, and the user uses the reactivate control and confirms
- **THEN** a clone of the viewed plan becomes the active plan of the chain, the previous screen is shown, and the home screen lists the clone instead of the former active plan

#### Scenario: Reactivating the viewed archived tail
- **WHEN** the viewed plan is archived, has no child, and the user uses the reactivate control and confirms
- **THEN** the viewed plan itself becomes active again, the previous screen is shown, and the home screen lists it with its existing history ("Last tracked" date and duration estimate)

#### Scenario: Confirmation states the outcome
- **WHEN** the user uses the reactivate control
- **THEN** the confirmation says the plan will be made active again when it has no child, and that a copy will become the active version otherwise

#### Scenario: Cancelling reactivation
- **WHEN** the user uses the reactivate control and cancels the confirmation
- **THEN** no plan is created, hidden, or made active

#### Scenario: No control on an active plan
- **WHEN** the viewed plan is active, whether or not its parent is archived
- **THEN** no reactivate control is shown
