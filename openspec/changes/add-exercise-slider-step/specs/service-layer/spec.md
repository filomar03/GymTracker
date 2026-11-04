## ADDED Requirements

### Requirement: Exercises carry a slider step
Every exercise SHALL have a slider step: a finite number greater than 0, in weight units, defaulting to 0.5. Databases created before this field existed SHALL gain it on first use with 0.5 for every existing exercise, without losing data. The step belongs to the exercise, so every plan using the exercise shares it.

#### Scenario: New exercise defaults to 0.5
- **WHEN** an exercise is created without a slider step
- **THEN** its slider step is 0.5

#### Scenario: Existing database is upgraded
- **WHEN** the app opens a database whose exercises have no slider step
- **THEN** every exercise reads a slider step of 0.5 and all other data is unchanged

### Requirement: Tracking sets expose their slider bounds and step
Each set in the tracking view model SHALL carry the slider minimum, maximum and step that the seeded or unseeded slider rules give for that set's seed and its exercise's slider step.

#### Scenario: Seeded set
- **WHEN** a set has seed 100 and its exercise's slider step is 0.5
- **THEN** its view model has minimum 95, maximum 105 and step 0.5

#### Scenario: Unseeded set
- **WHEN** a set has no history
- **THEN** its view model has minimum 0, maximum 100 and step 1

### Requirement: Plan create and modify carry the slider step
Each exercise block given to plan create or modify SHALL carry a slider step, and plan detail and exercise blocks returned by the service SHALL report it. Create and modify SHALL reject, persisting nothing, a step that is not a finite number greater than 0. A step SHALL be stored on the exercise's shared `Exercise` row, so a changed step applies to every plan using that exercise. A modify whose only change is an exercise's slider step (and/or tips and title) SHALL NOT create a new plan version.

#### Scenario: Step stored on a new exercise
- **WHEN** a plan is created with a new exercise whose slider step is 2.5
- **THEN** the exercise's stored slider step is 2.5 and the plan detail reports 2.5

#### Scenario: Step-only edit does not clone
- **WHEN** an active plan is saved with the same exercises and only one exercise's slider step changed
- **THEN** the plan stays the active tail with no new version, and every plan using that exercise reads the new step

#### Scenario: Invalid step rejected
- **WHEN** a plan is created or modified with a slider step of 0, -1 or NaN
- **THEN** the call fails and nothing is stored

### Requirement: Stored slider step can be looked up by exercise name
The service layer SHALL offer a read that returns the stored slider step of the exercise with a given name (compared after trimming), or nothing when no such exercise exists.

#### Scenario: Existing name
- **WHEN** the step is looked up for " Squat " and an exercise "Squat" has step 2.5
- **THEN** 2.5 is returned

#### Scenario: Unknown name
- **WHEN** the step is looked up for a name no exercise has
- **THEN** nothing is returned
