## ADDED Requirements

### Requirement: Plan input is validated by the service
WorkoutService SHALL reject, before writing anything, any create or modify request whose title is blank, whose exercise list is empty, or in which an exercise has a blank name, sets or reps that are not positive integers, or a rest that is negative or not an integer. A rejected request SHALL throw an error whose message names the problem and SHALL leave the database unchanged, whichever caller made the request.

#### Scenario: Empty exercise list is rejected on create
- **WHEN** a plan is created with a title and no exercises
- **THEN** the service throws an error saying a plan needs at least one exercise and no plan is created

#### Scenario: Empty exercise list is rejected on modify
- **WHEN** an active plan is modified with an empty exercise list
- **THEN** the service throws, the plan keeps its exercises, and no clone is created

#### Scenario: Other invalid values are rejected without writes
- **WHEN** a plan is created with a blank title, or an exercise with zero sets
- **THEN** the service throws and no plan, exercise or plan-exercise row is written
