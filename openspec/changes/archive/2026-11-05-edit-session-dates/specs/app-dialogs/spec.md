## ADDED Requirements

### Requirement: Toasts for brief non-blocking messages
The app SHALL provide a toast: a short message shown over the screen in the app's theme colors, in both light and dark mode, that does not block interaction and disappears by itself after a few seconds. Showing a toast while another is visible SHALL replace it.

#### Scenario: Toast appears and disappears
- **WHEN** a screen shows a toast
- **THEN** the message is visible over the screen without a backdrop, the screen stays usable, and the toast is gone after a few seconds

#### Scenario: Replaced toast
- **WHEN** a second toast is shown while the first is visible
- **THEN** only the second message is shown
