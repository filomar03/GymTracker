# app-dialogs Specification

## Purpose

Defines how in-app dialogs (error alerts, confirmations, action menus) look and how they are dismissed, so they feel part of the app rather than the operating system.

## Requirements

### Requirement: Dialogs match the app's visual style
Every dialog SHALL be presented over a dimmed backdrop as a rounded surface using the app's theme colors, text styles and spacing, in both light and dark mode. It SHALL show a title, an optional message, and its buttons; destructive buttons SHALL be visually distinguished.

#### Scenario: Theme follows system
- **WHEN** a dialog is shown while the system is in dark mode
- **THEN** the dialog surface and text use the dark theme colors

#### Scenario: Destructive action is distinguished
- **WHEN** a dialog has a destructive button such as Delete
- **THEN** that button is visually distinct from the other buttons

### Requirement: Dialogs close when tapping outside
Tapping the backdrop outside a dialog's surface SHALL close it. If the dialog has a cancel button, closing this way SHALL have the same outcome as pressing that button; otherwise nothing else SHALL happen. Taps on the dialog surface SHALL NOT close it. On Android, the system back action SHALL close the dialog the same way.

#### Scenario: Tap outside a confirmation
- **WHEN** a confirmation dialog with Delete and Cancel is shown and the user taps outside it
- **THEN** the dialog closes and nothing is deleted

#### Scenario: Tap outside an error alert
- **WHEN** an error alert with a single OK button is shown and the user taps outside it
- **THEN** the dialog closes

#### Scenario: Tap inside the dialog
- **WHEN** the user taps the dialog's title or message
- **THEN** the dialog stays open

### Requirement: Dialogs can chain
Pressing a dialog button that opens another dialog (e.g. Delete in a context menu opening a confirmation) SHALL replace the first with the second; the second SHALL be fully usable and dismissible.

#### Scenario: Context menu to confirmation
- **WHEN** the user presses Delete in a plan's context menu
- **THEN** the context menu closes and the delete confirmation is shown
