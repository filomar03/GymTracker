# Spec Delta

## ADDED Requirements

### Requirement: Visual values are checked to live in the theme
The test suite SHALL fail when a file under `src/app` or `src/components` contains a raw colour (hex, `rgb(`, `rgba(`, `hsl(`), a numeric border radius or a numeric font size. The theme file is the only place those values may be written.

#### Scenario: A literal colour is added to a component
- **WHEN** a component under `src/components` is edited to contain `color: "#fff"`
- **THEN** `npm test` fails and names the file and the literal

#### Scenario: A themed value passes
- **WHEN** components reference only theme tokens for colours, radii and font sizes
- **THEN** the check passes
