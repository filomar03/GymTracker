## MODIFIED Requirements

### Requirement: Home screen resolves an in-progress session
While a session is in progress, the home screen and the Progress calendar screen SHALL each show the same compact card titled "Resume", distinct from the plan cards and pinned at the bottom of the screen outside the scrolling content with a clear separation from it, naming the plan being tracked and the time the session was started. The card SHALL be absent when no session is in progress. The card is an addition: it SHALL NOT hide, replace, move, or alter the plan card of the plan being tracked. Tapping the card SHALL open the in-progress session on the tracking screen. Tapping the plan card of the plan being tracked (any version of its chain) SHALL open the in-progress session on the tracking screen directly, on the version it was started on. Holding the card, or tapping the plan card of any other plan, SHALL present a choice to resume, complete, or discard the session; resuming SHALL open the session on the tracking screen, completing SHALL end it, and discarding SHALL, after confirmation, remove the session and its recorded data. The choice presented by holding the card SHALL also offer Edit, which opens the session's detail screen; the choice presented by tapping a plan card SHALL NOT. The choice SHALL NOT be presented automatically when the app starts or the screen gains focus.

#### Scenario: Card shown while a session is in progress
- **WHEN** a session of plan "Push day" is in progress and the home screen is shown
- **THEN** a compact "Resume" card is pinned at the bottom of the screen, separated from the plan list, showing "Push day" and the time the session started

#### Scenario: Plan card stays visible
- **WHEN** plan "Push day" has a session in progress and the home screen is shown
- **THEN** the "Push day" plan card is still listed in its usual position with its usual content, and the "Resume" card is shown in addition to it

#### Scenario: Card on the Progress tab
- **WHEN** a session is in progress and the Progress calendar is shown
- **THEN** the same "Resume" card is pinned at the bottom of the screen; tapping it opens the session on the tracking screen, holding it presents the same choice, and after complete or discard the card disappears and the calendar's highlighted days are current

#### Scenario: Card hidden without a session
- **WHEN** no session is in progress
- **THEN** neither the home screen nor the Progress calendar shows a "Resume" card

#### Scenario: Startup offers resume/complete/discard
- **WHEN** the app is launched while a session is in progress
- **THEN** the home screen shows the "Resume" card, which offers resume by tap and edit/complete/discard by hold, and no choice is presented automatically

#### Scenario: Resume continues the existing session
- **WHEN** the user taps the "Resume" card, or chooses resume in the presented choice
- **THEN** the existing in-progress session is opened on the tracking screen

#### Scenario: Hold shows the choice
- **WHEN** the user holds the "Resume" card
- **THEN** the choice to resume, edit, complete, or discard the in-progress session is presented

#### Scenario: Plan-card tap offers no Edit
- **WHEN** a session of plan "Push day" is in progress and the user taps the card of another plan, "Pull day"
- **THEN** the choice to resume, complete, or discard the in-progress session is presented, without an Edit option

#### Scenario: Tapping the tracked plan's card resumes
- **WHEN** a session of plan "Push day" is in progress and the user taps the "Push day" plan card
- **THEN** the in-progress session is opened on the tracking screen, no choice is presented, and no session is started

#### Scenario: Tracked plan edited during the session
- **WHEN** plan "Push day" was edited while its session is in progress, so its card shows the new version, and the user taps that card
- **THEN** the in-progress session is opened on the tracking screen, on the version it was started on, and no choice is presented

#### Scenario: Edit opens the session detail
- **WHEN** the user holds the "Resume" card and chooses Edit
- **THEN** the session detail screen of the in-progress session is shown over the tabs, and the session stays in progress

#### Scenario: Complete ends the session
- **WHEN** the user chooses complete
- **THEN** the in-progress session is ended and the "Resume" card disappears

#### Scenario: Discard removes the session
- **WHEN** the user chooses discard and confirms
- **THEN** the in-progress session and its recorded data are removed and the "Resume" card disappears

#### Scenario: Card appears after starting a session
- **WHEN** the user starts tracking a plan and then returns to the home screen without completing it
- **THEN** the "Resume" card is shown for that session
