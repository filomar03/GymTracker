## ADDED Requirements

### Requirement: The weight slider's track is easy to see
The weight slider's track SHALL be 6 dp thick with rounded ends. Its filled part SHALL run from the track's start to the centre of the thumb, in the accent colour on an editable set and in the secondary text colour on a read-only set, and the rest of the track SHALL be drawn in a fainter track colour. The thumb's size, its position for a weight and the drag behaviour SHALL be unchanged.

#### Scenario: Thick track
- **WHEN** a set's weight slider is shown
- **THEN** its track is 6 dp thick, with rounded ends

#### Scenario: Filled part follows the thumb
- **WHEN** the weight is at the middle of the slider's range, and then the user drags it to the top of the range
- **THEN** the filled part first ends under the thumb at the middle, then fills the whole track

#### Scenario: Read-only set
- **WHEN** a completed set's slider is shown
- **THEN** its filled part and thumb are in the secondary text colour, on the same 6 dp track
