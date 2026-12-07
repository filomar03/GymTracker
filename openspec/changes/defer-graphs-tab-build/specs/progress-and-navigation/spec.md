# Spec Delta

## ADDED Requirements

### Requirement: Graphs view does not delay opening a session
Opening a session SHALL NOT build the Graphs view while the screen is still sliding in, unless the user selects the Graphs tab first. The Graphs view SHALL be built once the screen has arrived, so that selecting or swiping to the tab afterwards shows the graphs with no empty page.

#### Scenario: Session opens on Replay
- **WHEN** the user opens a completed session
- **THEN** Replay is shown and the graphs are built only after the screen has arrived

#### Scenario: Graphs selected before the screen has arrived
- **WHEN** the user selects the Graphs tab while the screen is still sliding in
- **THEN** the graphs are shown at once

#### Scenario: Swiping to Graphs
- **WHEN** the screen has arrived and the user drags from Replay towards Graphs
- **THEN** the graphs are visible as the page comes in

#### Scenario: Opened with no transition
- **WHEN** a session screen is opened by a link, with no slide
- **THEN** the graphs are still built shortly after
