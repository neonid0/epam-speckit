# Data Model: Interactive Earthquake Sandbox

All values are in memory. Units are part of field names. Simulated time `t` is seconds after rupture.

## Scenario (immutable input)

| Field | Range | Default |
|---|---|---|
| `magnitude` | 4.0–7.5, step 0.1 | 6.5 |
| `depthKm` | 5–30, step 1 | 10 |
| `cityDistanceKm` | 10–150, step 1 | 60 |
| `sequence` | Integer 1–9999 | 1 |

Out-of-range or non-finite values are rejected with the allowed range. A scenario fully determines
every result below.

## SimulationResult (derived, immutable)

- **Fault**: `lengthKm`, `widthKm`, `topDepthKm`, `meanSlipM`, `extrapolated`
- **Wave speeds**: `p`, `s`, `surface` in km/s
- **Aftershocks**: list of `timeDays`, `magnitude`, `position` in km, sorted by time
- **Buildings**: list of Building
- **Wave-phase end**: city surface-wave arrival plus one envelope length

## GroundRecord (per surface distance)

- `distanceKm`, `dtS` = 0.01, `accelMs2` with radial, transverse and vertical arrays
- `arrivals`: P, S and surface times in seconds, and `surfaceMerged` when D ≤ 2.338·h
- `peakGroundAccelG`: geometric mean of horizontal peaks
- Valid distance: 0 to the smaller of 1.25 × city distance and the distance where R = 200 km

## Station

- `distanceKm`, starts at `cityDistanceKm`. Moving it creates a new GroundRecord and nothing else.

## Building

- `id`, `heightM`, `storeys`, `offsetKm`, `periodS`, `roofDisplacementM` over time, `peakRoofM`
- At least four height classes: 6, 15, 40 and 100 m
- Each building uses the record at its own distance

## Explanation

- `id`, `classification` (`calculated`, `approximated`, `illustrative`), `text`, `source`
- Every visible effect and value has exactly one. A test fails when any is missing.

## Playback (mutable)

- `phase`, `phaseTime`, `speed`, `paused`, `view` (`underground`, `surface`)
- Wave-phase speeds: 0.25×, 1×, 4× (default) and 10×

```text
ready → stress → waves → aftershocks → finished
  ↑________restart from any phase_________|
```

| Phase | Simulated span | Shown in | Disclosure |
|---|---|---|---|
| `stress` | Years | 12 s | Time compressed |
| `waves` | Rupture to wave-phase end | Set by speed | Current speed |
| `aftershocks` | 30 days | 20 s | Time compressed |

- Pausing is a flag on any running phase. A hidden tab sets it.
- Edited settings are held as a draft and replace the scenario only on the next start.

## Preferences (mutable)

- `lighting` (`ray-traced`, `simple`), `volume` 0–1, `muted`, `reducedMotion`
- None of these may be an input to the simulation.
