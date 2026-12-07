## MODIFIED Requirements

### Requirement: Day screen session list
The day screen SHALL be titled with its date and SHALL list the completed sessions that started on that date, oldest first, as cards showing the workout title, the start time labelled "Started at" (for example "Started at 14:32"), and the duration labelled "Duration" (for example "Duration 45 min"). Each card SHALL also show the same colour circle as a home plan card (see the app-foundation capability, "Plan cards show their colour mark"), in the colour of the session's plan chain: the palette colour at the chain's colour slot modulo the palette size, so it matches the plan's home card and the calendar colour of a single-session day. The circle SHALL be decorative and SHALL NOT change the card's tap or hold. Sessions of archived plan versions SHALL be listed too, with their chain's colour. Tapping a card SHALL open that session's detail screen in place of the day screen, so that going back from the detail returns to the Progress calendar. Whenever the day screen loses focus (for example by switching tab or by opening a screen over the tabs) it SHALL be removed from the navigation stack, so returning to the Progress tab shows the calendar. When the day screen is opened for a date with exactly one session, it SHALL show that session's detail screen instead; when the date has no sessions, it SHALL say so.

#### Scenario: Cards for each session
- **WHEN** the day screen shows a date with two completed sessions
- **THEN** two cards are listed, oldest first, each with the workout title, start time, duration and colour circle

#### Scenario: Card labels
- **WHEN** a session started at 14:32 and lasted 45 minutes
- **THEN** its card shows "Started at 14:32" and "Duration 45 min"

#### Scenario: Circle matches the plan's colour
- **WHEN** the day screen lists a session of a plan whose chain has slot 2
- **THEN** the card's circle has the same colour as that plan's home card

#### Scenario: Different plans, different circles
- **WHEN** a day's two sessions belong to chains with slots 0 and 1
- **THEN** their cards' circles have different colours

#### Scenario: Archived version keeps the chain colour
- **WHEN** a listed session belongs to an archived version of a plan
- **THEN** its circle has the colour of the plan's chain, the same as the active version's home card

#### Scenario: Circle is not announced
- **WHEN** a screen reader focuses a session card on the day screen
- **THEN** it reads the title and details only, with no mention of the circle

#### Scenario: In-progress session card
- **WHEN** one of the day's sessions is still in progress
- **THEN** no card is listed for it

#### Scenario: Empty day
- **WHEN** the day screen is opened for a date with no sessions
- **THEN** a message says there are no sessions on that day

#### Scenario: Opening a session replaces the day screen
- **WHEN** the user taps a session card on the day screen and then goes back from the session detail
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Switching tab dismisses the day screen
- **WHEN** the day screen is open and the user taps the Workouts tab, then the Progress tab
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Opening a screen over the tabs dismisses the day screen
- **WHEN** the day screen is open with a session in progress and the user taps the Resume card, then goes back from the tracking screen
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Deleting from the day list keeps the screen
- **WHEN** the user long-presses a card on the day screen and confirms the deletion
- **THEN** the day screen stays open and its list reloads in place
