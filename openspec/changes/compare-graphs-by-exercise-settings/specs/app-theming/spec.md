# Spec Delta

## MODIFIED Requirements

### Requirement: The theme owns every visual value
Every colour, border radius, font size and component size used by the app SHALL be defined in the theme object and read from it by components. This SHALL include dialog button colours, graph line colours, slider track colours, text shown on the accent colour, success and destructive colours, and borders and dividers, in both light and dark mode. Changing a theme value SHALL change that appearance everywhere it is used.

#### Scenario: Changing the accent in one place
- **WHEN** the accent colour in the theme is changed
- **THEN** buttons, links, selected calendar days, slider fill, dialog buttons and graph highlights all change to it with no other edit

#### Scenario: Both colour schemes are covered
- **WHEN** the device switches between light and dark mode
- **THEN** every screen, dialog and chart uses the matching theme values

### Requirement: Inputs and choices use the shared look
Text and number inputs SHALL be soft filled fields without visible borders. The Graphs Exercise match, Period and Minimum cut choices SHALL use the app's own segmented-control look instead of the system switch and bordered chips. A session's Started and Ended values in Replay edit mode SHALL be shown in the accent colour to show they are tappable. Behaviour of these controls SHALL be unchanged.

#### Scenario: Started and Ended look tappable
- **WHEN** a Replay is being edited
- **THEN** the date and the time of Started and of Ended are each shown in the accent colour; tapping a date opens the date picker and tapping a time opens the time picker (see "Date and time are picked in the app's own pickers")

#### Scenario: Graph smoothness
- **WHEN** a progress graph is drawn
- **THEN** its line is a smooth curve through the same data points, and a point's value and date are unchanged
