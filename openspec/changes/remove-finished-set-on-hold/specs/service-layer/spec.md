## ADDED Requirements

### Requirement: The last stored set of an exercise can be un-recorded
The service SHALL offer a write that deletes one stored set of the session in progress, given the exercise position and the set index. It SHALL accept only the highest-index stored set of that exercise, so storage stays gap-free. It SHALL fail and write nothing for a session that does not exist or is completed, an unknown exercise, an index outside the exercise's set count, a set that is not stored, or a stored set with a later stored set in its exercise. Other exercises and the session's feedback, start and end SHALL be unchanged.

#### Scenario: Last stored set is deleted
- **WHEN** sets 1 and 2 of the first exercise are stored and set 2 is un-recorded
- **THEN** set 2 is no longer stored, set 1 is unchanged, and set 2 can be stored again with new values

#### Scenario: Earlier set refused
- **WHEN** sets 1 and 2 of the first exercise are stored and set 1 is un-recorded
- **THEN** the call fails and both sets stay stored

#### Scenario: Unstored set refused
- **WHEN** set 2 of the first exercise is not stored and set 2 is un-recorded
- **THEN** the call fails and nothing changes

#### Scenario: Completed session refused
- **WHEN** a completed session's last set of an exercise is un-recorded
- **THEN** the call fails and the session's sets are unchanged

#### Scenario: Other exercises unaffected
- **WHEN** the first and second exercises each have stored sets and the first exercise's last stored set is un-recorded
- **THEN** every set of the second exercise is still stored with its values
