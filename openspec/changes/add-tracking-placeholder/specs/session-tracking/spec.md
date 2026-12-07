# Spec Delta

## ADDED Requirements

### Requirement: Tracking screen shows placeholders while it slides in
While the tracking screen is sliding in, it SHALL show the workout's header, the "Complete workout" button and one plain placeholder block per exercise, with no controls inside the blocks. The exercise cards SHALL replace the blocks once the screen has arrived, and the screen SHALL then bring the current exercise into view.

#### Scenario: Starting a workout with three exercises
- **WHEN** the user taps the card of a plan with three exercises
- **THEN** the screen slides in with the header, three placeholder blocks and the button, then shows the three cards

#### Scenario: Resuming mid-workout
- **WHEN** the user resumes a session whose first two exercises are done
- **THEN** once the cards appear, the third exercise is brought into view

#### Scenario: Opened with no transition
- **WHEN** the tracking screen is opened by a link, with no slide
- **THEN** the cards still appear shortly after
