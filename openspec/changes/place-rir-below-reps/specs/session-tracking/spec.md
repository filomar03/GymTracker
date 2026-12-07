# Spec Delta

## MODIFIED Requirements

### Requirement: The shown set shows the RIR target
The tracking screen SHALL show, directly below the shown set's number of reps and centred on it, the exercise's RIR target as "RIR <n>" (for example "RIR 2"), not beside the reps buttons. It SHALL be the same for every set of the exercise, SHALL be shown whether the set is open or completed, and SHALL be display-only: it has no control and nothing about it is recorded in the session.

#### Scenario: Target shown by the reps
- **WHEN** the tracking screen shows set 1 of an exercise whose RIR target is 2
- **THEN** "RIR 2" is shown directly below that set's number of reps, between the "−" and "+" buttons

#### Scenario: Same target on every set
- **WHEN** the user steps from set 1 to set 3 of that exercise
- **THEN** set 3 also shows "RIR 2"

#### Scenario: Completed set keeps the target
- **WHEN** a set has been completed and is read-only
- **THEN** it still shows "RIR 2" below its number of reps
