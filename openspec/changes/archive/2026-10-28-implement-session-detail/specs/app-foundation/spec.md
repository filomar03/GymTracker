# Spec Delta

## MODIFIED Requirements

### Requirement: App boots and navigates
The application SHALL start without error and SHALL present a navigable route structure matching the `screen_map` file: two top-level entries (Workouts home and Progress) plus the `workouts` (create, view, edit, tracking), `progress` (day, session), and root routes. In this foundation stage each screen MAY be a stub, except the Workouts home screen, the plan creation screen, the plan edit screen, the plan view screen, the tracking screen, the Progress calendar, the day screen, and the session detail screen, which are working screens; every route SHALL resolve to a renderable screen and navigation between them SHALL work.

#### Scenario: App launches to a working home
- **WHEN** the app is launched
- **THEN** it renders the Workouts home screen without crashing and the Progress entry is reachable

#### Scenario: Stub routes resolve
- **WHEN** the user navigates to any route in the `screen_map`
- **THEN** a screen renders for that route (stub content is acceptable) and back navigation returns to the previous screen
