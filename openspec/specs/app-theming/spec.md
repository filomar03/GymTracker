# app-theming Specification

## Purpose
Defines how GymTracker's visual style is held together: one theme object owns every visual value, and shared parts (app bar, titles, icon actions, action footer) make every screen look and behave alike.

## Requirements

### Requirement: The theme owns every visual value
Every colour, border radius, font size and component size used by the app SHALL be defined in the theme object and read from it by components. This SHALL include dialog button colours, graph line colours, toggle and slider track colours, text shown on the accent colour, success and destructive colours, and borders and dividers, in both light and dark mode. Changing a theme value SHALL change that appearance everywhere it is used.

#### Scenario: Changing the accent in one place
- **WHEN** the accent colour in the theme is changed
- **THEN** buttons, links, selected calendar days, slider fill, dialog buttons and graph highlights all change to it with no other edit

#### Scenario: Both colour schemes are covered
- **WHEN** the device switches between light and dark mode
- **THEN** every screen, dialog and chart uses the matching theme values

### Requirement: One app bar on every screen
Every screen SHALL show the same app bar: taller than the system default, with a larger, bold, left-aligned title and its actions as icon buttons on the right. Navigation behaviour (back, stack, tabs, deep links) SHALL be unchanged. Where a screen has a title inside its content, it SHALL use the shared heading size, which is smaller than the former 48 px title and the same on every screen.

#### Scenario: Same app bar everywhere
- **WHEN** the user visits Workout plans, Progress, a day, a session, a plan view, create, edit and tracking
- **THEN** each shows an app bar of the same height and title style

#### Scenario: Back navigation unchanged
- **WHEN** the user presses back on a pushed screen
- **THEN** the previous screen is shown, as before the restyle

#### Scenario: Content titles share one size
- **WHEN** the plan view, tracking and session detail screens show a title inside their content
- **THEN** all three use the same heading size

### Requirement: Icon actions keep their labels
Actions shown as icons SHALL keep an accessibility label naming the action. Text that carries meaning (such as a plan's "3 sets · 8 reps · rest 60 s" or a card's "Started at" label) SHALL be written as text, not replaced by symbols.

#### Scenario: Rest timer controls are icons
- **WHEN** a set's rest timer is shown
- **THEN** its start control is a timer icon labelled "Start rest timer" and its skip control is a double right chevron icon labelled "Skip rest timer"

#### Scenario: Clear feedback is an icon
- **WHEN** an exercise's feedback field is shown
- **THEN** its clear control is an icon labelled "Clear feedback for <exercise name>"

#### Scenario: Plan block prescription is words
- **WHEN** a plan view shows an exercise with 3 sets, 8 reps and 60 s rest
- **THEN** it reads "3 sets · 8 reps · rest 60 s"

### Requirement: Primary action stays reachable
On the Create, Edit and Tracking screens the primary action (Save, Save changes, Complete workout) SHALL stay visible at the bottom of the screen without scrolling, and SHALL NOT cover any content: the content SHALL be scrollable to its end with the last item fully visible above the action.

#### Scenario: Action visible on a long form
- **WHEN** a plan has more exercises than fit on the screen
- **THEN** the Save action is visible without scrolling

#### Scenario: Last exercise not covered
- **WHEN** the user scrolls the Tracking screen to its end
- **THEN** the last exercise block is fully visible above the Complete workout action

### Requirement: Inputs and choices use the shared look
Text and number inputs SHALL be soft filled fields without visible borders. The Graphs toggle and the Period and Minimum cut choices SHALL use the app's own toggle and segmented-control look instead of the system switch and bordered chips. A session's Started and Ended values in Replay edit mode SHALL be shown in the accent colour to show they are tappable. Behaviour of these controls SHALL be unchanged.

#### Scenario: Started and Ended look tappable
- **WHEN** a Replay is being edited
- **THEN** the date and the time of Started and of Ended are each shown in the accent colour; tapping a date opens the date picker and tapping a time opens the time picker (see "Date and time are picked in the app's own pickers")

#### Scenario: Graph smoothness
- **WHEN** a progress graph is drawn
- **THEN** its line is a smooth curve through the same data points, and a point's value and date are unchanged

### Requirement: Date and time are picked in the app's own pickers
Dates and times SHALL be picked in pickers drawn by the app, in the dialog style (the dialog surface over a dimmed backdrop, Cancel and Done buttons), identical on every platform; the system date and time dialogs SHALL NOT be used. The date picker SHALL show a month and year stepper over a month grid, with the picked day as an accent circle; the grid SHALL always take the room of six weeks, so the dialog keeps its size whichever month is shown. The time picker SHALL show an hour stepper (00 to 23) and a minute stepper (00 to 59), each changing by one and wrapping. Done SHALL report the picked value; Cancel and tapping outside SHALL change nothing.

#### Scenario: The picker is in the app's style
- **WHEN** the user taps the date of a Started or Ended field on Android or iOS
- **THEN** an in-app dialog opens showing the month and year steppers and a month grid, not the system date dialog

#### Scenario: Picking a day
- **WHEN** the user steps to November 2026 and taps 12, then Done
- **THEN** the field's date becomes 12 November 2026 and its time is unchanged

#### Scenario: Months with fewer rows keep the size
- **WHEN** the user steps from a month that needs six rows to one that needs four
- **THEN** the dialog keeps the same height

#### Scenario: Stepping the time
- **WHEN** the time picker shows 23:59 and the user steps the minute up
- **THEN** the minute wraps to 00 and the hour stays 23; stepping the hour up from 23 shows 00

#### Scenario: Cancelling
- **WHEN** the user opens either picker, changes the selection, and taps Cancel or outside it
- **THEN** the field keeps its previous value
