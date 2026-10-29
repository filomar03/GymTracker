## ADDED Requirements

### Requirement: Close view chain
Every plan view screen SHALL show a close (X) control in the app bar. Using it SHALL remove from the navigation stack all consecutive plan view screens at the top of the stack, and only those, so the user lands on the screen that opened the first view of the chain. Screens beneath that point SHALL stay on the stack unchanged.

#### Scenario: Closing a chain of views opened from the home list
- **WHEN** the user opened a plan's view from the home list, followed the parent link twice (three view screens on the stack), and uses the close control
- **THEN** all three view screens are removed and the home list is shown

#### Scenario: Closing a chain opened from a session
- **WHEN** the user opened a view from a session detail screen, followed the parent link once, and uses the close control
- **THEN** both view screens are removed and the session detail screen is shown, not the screen beneath it

#### Scenario: Single view screen
- **WHEN** only one view screen is on top of the stack and the user uses the close control
- **THEN** that screen is removed and the previous screen is shown

#### Scenario: Back is unaffected
- **WHEN** the user uses Back on a view screen within a chain
- **THEN** only that one view screen is removed
