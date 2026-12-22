# Contract: Simulation Core

`src/sim/` is pure TypeScript. It MUST NOT import from Three.js, the DOM, Web Audio or any other
project folder, and MUST NOT read the clock or `Math.random`.

```ts
type Result<T> =
  | { ok: true; value: T }
  | { ok: false; errors: { field: string; min: number; max: number }[] };

parseScenario(input: unknown): Result<Scenario>;
simulate(scenario: Scenario): SimulationResult;
groundRecord(scenario: Scenario, distanceKm: number): GroundRecord;
waveRadii(scenario: Scenario, t: number): { pKm: number; sKm: number; surfaceKm: number };
sampleGround(record: GroundRecord, t: number): { radial: number; transverse: number; vertical: number };
roofDisplacement(building: Building, t: number): number;
```

## Guarantees

- Equal inputs give bit-identical outputs in the same browser, in any call order.
- `waveRadii` returns `pKm` and `sKm` as distances from the focus, and `surfaceKm` as distance from the
  epicentre. A front that has not reached the surface returns `surfaceKm` = 0.
- A front reaches a station at the arrival time in that station's record, within 0.01 s.
- `sampleGround` interpolates linearly and returns zero outside the record.
- `groundRecord` completes within 50 ms on the reference laptop, so a moved station updates at once.
- Returned objects are never changed after they are returned.

## Consumers

Rendering, seismograph and sound read these results at the same `t` from one playback clock. None may
compute its own physical value.
