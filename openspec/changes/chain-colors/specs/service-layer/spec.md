## ADDED Requirements

### Requirement: Every plan chain has a computed colour slot
Each plan chain SHALL have a colour slot, never stored: the rank (0-based) of its root, a plan without a parent, among all roots in the database, hidden ones included, ordered by id. Every version of a chain SHALL have its root's slot. Editing, renaming, archiving, reactivating or deleting a plan whose root stays in the database SHALL NOT change any chain's slot.

#### Scenario: Slots follow the order of the roots
- **WHEN** the database holds roots with ids 1, 4 and 9 (ids 2 and 3 being clones in root 1's chain)
- **THEN** the chains of roots 1, 4 and 9 have slots 0, 1 and 2

#### Scenario: A clone keeps its chain's slot
- **WHEN** a plan with slot 1 is modified as a clone
- **THEN** the new active version has slot 1 and no other chain's slot changes

#### Scenario: Hidden chains keep their slot
- **WHEN** a tracked plan with slot 0 is deleted (hidden, its root kept)
- **THEN** its past sessions still have slot 0 and the other chains keep their slots

#### Scenario: Removing an untracked root shifts later chains
- **WHEN** a never-tracked root plan with slot 1 is deleted and removed from the database, and a later chain had slot 2
- **THEN** that later chain now has slot 1

### Requirement: Plan cards carry their colour slot
Each plan card returned for the home screen SHALL carry its chain's colour slot.

#### Scenario: Card slot
- **WHEN** the active plans are requested and a plan's chain has slot 3
- **THEN** that plan's card carries slot 3

### Requirement: Calendar days carry a session count and a colour slot
The service SHALL offer a read of a calendar month (year and month 1-12, rejected otherwise as for the existing session-days read). It SHALL return each local day of that month on which at least one completed session started, ascending, with the number of those sessions and, when that number is exactly one, the colour slot of that session's chain. A session in progress SHALL NOT count.

#### Scenario: One session
- **WHEN** one completed session of a chain with slot 2 started on 3 March
- **THEN** 3 March is returned with 1 session and slot 2

#### Scenario: Several sessions
- **WHEN** two completed sessions started on 4 March, of the same chain or of different chains
- **THEN** 4 March is returned with 2 sessions and no slot

#### Scenario: In progress ignored
- **WHEN** a session started on 5 March is still in progress and no other session started that day
- **THEN** 5 March is not returned
