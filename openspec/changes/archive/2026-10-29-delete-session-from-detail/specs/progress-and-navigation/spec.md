## ADDED Requirements

### Requirement: Deleting a session from its detail screen
The Replay view SHALL offer a Delete action next to Edit while it is read-only, and SHALL NOT show it while editing. Delete SHALL ask the user to confirm. On confirmation the session and all of its recorded data SHALL be deleted and the user SHALL be returned to the Progress calendar, whichever screen the session was opened from. Cancelling SHALL change nothing.

#### Scenario: Delete the only session of a day
- **WHEN** the user opens a day's only session from the calendar, taps Delete and confirms
- **THEN** the session is deleted, the Progress calendar is shown, and that day is no longer highlighted

#### Scenario: Delete from a day with two sessions
- **WHEN** the user opens one of a day's two sessions from the day screen, taps Delete and confirms
- **THEN** the session is deleted and the Progress calendar is shown, not the day screen; the day stays highlighted, and tapping it opens the remaining session

#### Scenario: Cancel keeps the session
- **WHEN** the user taps Delete and cancels the confirmation
- **THEN** the session detail screen stays open and the session is unchanged

#### Scenario: Not available while editing
- **WHEN** the Replay view is in edit mode
- **THEN** no Delete action is shown; Cancel and Save are
