## MODIFIED Requirements

### Requirement: Sets are inserted in order
The service SHALL offer a write that inserts the next set of an exercise of an in-progress session, given the exercise position, the set index, reps (an integer of 0 or more) and weight (a finite number of 0 or more, stored to three decimals). It SHALL accept a set only when every earlier set of the same exercise is already stored, and only for an index within the exercise's set count; otherwise it SHALL fail and write nothing. Sets of other exercises SHALL NOT matter: exercises can be recorded in any order or interleaved. Storing a set that already exists SHALL fail.

#### Scenario: Next set is accepted
- **WHEN** set 1 of the first exercise is stored and set 2 is inserted with 8 reps and 60
- **THEN** set 2 is stored with 8 reps and 60

#### Scenario: Gap is refused
- **WHEN** no set of the first exercise is stored and set 2 is inserted
- **THEN** the call fails and nothing is stored

#### Scenario: Earlier exercise first
- **WHEN** the first exercise has an unstored set and the second exercise's set 1 is inserted
- **THEN** set 1 of the second exercise is stored, and the first exercise's sets are unchanged

#### Scenario: Interleaved exercises
- **WHEN** set 1 of exercise 1, set 1 of exercise 2 and set 2 of exercise 1 are inserted in that order
- **THEN** all three are stored, and completing the session then stores only the remaining sets with 0 reps

#### Scenario: Duplicate refused
- **WHEN** set 1 is already stored and set 1 is inserted again
- **THEN** the call fails and the stored set is unchanged
