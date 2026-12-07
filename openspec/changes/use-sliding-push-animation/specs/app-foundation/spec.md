# Spec Delta

## ADDED Requirements

### Requirement: Pushed screens slide across the full width
Every screen pushed on top of another SHALL enter by sliding horizontally across the full width of the screen from the right, and SHALL leave the same way in reverse when it is closed. On Android it SHALL NOT use the system's short-distance, fading push.

#### Scenario: Opening a screen from a tab
- **WHEN** the user taps a plan card, or a calendar day with one session
- **THEN** the new screen slides in from the right across the full width

#### Scenario: Opening the day screen inside the Progress tab
- **WHEN** the user taps a calendar day with two or more sessions
- **THEN** the day screen slides in from the right above the tab bar, which stays in place

#### Scenario: Going back
- **WHEN** the user goes back from a pushed screen
- **THEN** it slides out to the right and the screen below is shown
