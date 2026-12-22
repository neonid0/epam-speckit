# Feature Specification: Seismic Protection Comparison

**Status**: Implemented, supersedes `001-earthquake-sandbox` | **Created**: 2026-12-22

**Input**: Compare four apartment buildings in one earthquake: conventional reinforced concrete, strengthened, sliding base isolation, and a roof mass damper. At least 16 floors, adjustable. Realistic 3D European riverside without ray tracing, free mouse camera, detailed section with rooms, visible forces.

## User Stories

1. **Compare (P1)**: The user starts one earthquake and sees all four buildings respond, with peak drift, floor acceleration and base shear for each.
2. **Look inside (P1)**: The user opens a section with adjustable depth and width, or shows the bare frame.
3. **See forces (P1)**: Arrows show floor inertia, base shear and ground acceleration; frame colour shows demand against yield.
4. **Change the test (P2)**: The user changes floors (16–40), shaking strength, soil, duration, isolator period and damper mass.
5. **Explore (P2)**: The user orbits, pans and zooms freely, or jumps to preset views; time can be paused, slowed and scrubbed.

## Requirements

- **FR-001**: All four buildings receive the same ground motion. The isolated and damped buildings use the conventional frame, so differences come from the device alone.
- **FR-002**: Motion, forces, cracks and damage labels come from the simulation. Enlarged motion states its factor on screen.
- **FR-003**: The scene has a river, a single-lane road with parked bicycles, back streets, boats, traffic, pedestrians and gulls.
- **FR-004**: The interface is in Turkish. Sound is optional and off by default.
- **FR-006**: Overloaded storeys lose strength and can collapse under the building's own weight. Collapsed buildings topple and break into pieces that land in the street and river; wall panels can fall earlier. Scrubbing back restores them.
- **FR-005**: Playback stays above 50 fps on the reference MacBook Pro M4 Pro.

## Model and limits

- Shear building, one horizontal direction, bilinear storeys, 5% damping. Periods follow the ASCE 7 approximate formulas.
- Friction-pendulum isolator; damper tuned with Den Hartog's formulas; ground motion is synthetic Kanai–Tajimi noise or a resonant sine.
- Damage labels use FEMA 356 storey-drift limits. Strengths, masses and friction are typical assumed values, not a real design.
- Collapse is declared at 8% storey drift, with strength loss and P-delta included. The toppling direction (biased toward the river), break pattern, dust and rubble are illustrative rigid-body motion. Falling pieces knock down trees and bikes but do not damage neighbouring buildings or boats.
- Not modelled: torsion, vertical shaking, soil–structure interaction, wind. Crack patterns are illustrative.
