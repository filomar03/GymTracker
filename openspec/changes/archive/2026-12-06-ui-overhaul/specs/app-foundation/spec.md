# Spec Delta

## MODIFIED Requirements

### Requirement: Home screen lists active plans
The home screen (Workouts tab) SHALL display all active plans as cards sorted with the longest-untracked plan first: plans with no completed session come first, then plans by the start date of their most recent completed session, oldest first, and each card SHALL show the plan title, the date the plan was last tracked (or "Never tracked" when it has no completed session), and its estimated workout duration written as "N min estimated duration" (or "No duration estimate" when it has no completed session). Only completed sessions SHALL count: a session still in progress SHALL NOT affect a plan's MRU position, its last tracked date, or its duration estimate. The last tracked date SHALL be the start date of the plan's most recent completed session, the same session that determines its MRU position. The Workouts tab's app bar SHALL show the title "Workout plans" and no create action. The list SHALL end with an empty "new plan" card, always last, showing only a centred plus symbol and labelled "Create plan"; tapping it SHALL open plan creation and holding it SHALL do nothing. The visible text inside the screen SHALL not repeat the word "workout". When there are no active plans, the screen SHALL show a vertically centered empty state whose text ("No plans yet.") and create button prompt plan creation; the new-plan card is not shown then.

#### Scenario: Cards are listed least-recently-tracked first
- **WHEN** the home screen is displayed with several active plans, some with completed sessions
- **THEN** the cards are ordered with never-tracked plans first, then by last tracked date ascending, and each card shows the plan title, its last tracked date, and its estimated workout duration

#### Scenario: Plan without sessions shows no duration
- **WHEN** an active plan has no completed sessions
- **THEN** its card shows the title and "No duration estimate" in place of the estimated duration

#### Scenario: Card shows the last tracked date
- **WHEN** an active plan's most recent completed session started on 21 October
- **THEN** its card shows 21 October as the date the plan was last tracked

#### Scenario: Never-tracked plan shows no last tracked date
- **WHEN** an active plan has no completed session
- **THEN** its card shows "Never tracked" in place of the last tracked date

#### Scenario: Session in progress does not count
- **WHEN** a session of a plan is in progress and the user returns to the home screen
- **THEN** the plan's card keeps the MRU position, last tracked date, and duration estimate it had before the session started (for a plan with no completed session: "Never tracked" and "No duration estimate")

#### Scenario: App bar is titled "Workout plans"
- **WHEN** the home screen is displayed
- **THEN** the app bar shows the title "Workout plans" and no create action, and no visible text inside the screen repeats the word "workout"

#### Scenario: App-bar create action opens plan creation
- **WHEN** the user taps the create control, which is now the new-plan card at the end of the list rather than a "+" in the app bar
- **THEN** the plan creation screen is shown

#### Scenario: Estimated duration wording
- **WHEN** an active plan's estimate is 12 minutes
- **THEN** its card shows "12 min estimated duration"

#### Scenario: New-plan card is last and opens plan creation
- **WHEN** the home screen lists active plans and the user taps the empty card at the end of the list
- **THEN** the plan creation screen is shown, and the card shows only a plus symbol

#### Scenario: Holding the new-plan card does nothing
- **WHEN** the user holds the new-plan card
- **THEN** no menu or dialog opens and no screen changes

#### Scenario: Empty state when no active plans
- **WHEN** no active plans exist
- **THEN** the screen shows a vertically centered empty state with the text "No plans yet." and a create button, neither of which contains the word "workout", and no new-plan card
