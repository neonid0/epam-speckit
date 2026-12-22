# Implementation Plan: Interactive Earthquake Sandbox

**Branch**: `feat/earthquake-sandbox` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

A single-page 3D sandbox in which a user sets up an earthquake and explores its rupture, waves, city
shaking and aftershocks. A deterministic simulation core computes everything from four inputs. The 3D
view, seismograph and sound only read its results at one shared simulated time. Selected light effects
are ray traced during playback, and a paused view refines into a path-traced image.

Ray tracing speed is the main risk, so it is measured first. See [research.md](./research.md) section 4.

## Technical Context

**Language/Version**: TypeScript 7.1.2, Node.js 22.12+ for tooling

**Primary Dependencies**: three 0.188.0, three-mesh-bvh 0.10.1, three-gpu-pathtracer 0.0.31, all pinned
exactly

**Storage**: N/A

**Testing**: Vitest 5.1.2 for the simulation, Playwright 1.66.1 for flows and performance

**Target Platform**: Current desktop Chrome with WebGPU for ray tracing. Other current desktop browsers
use whichever lighting they support.

**Project Type**: Static single-page web application

**Performance Goals**: At 1080p, average ≥ 60 fps and never below 30 with ray tracing. Paused image
settles within 10 s. Ready within 5 s on 50 Mbps.

**Constraints**: Identical results at every speed and lighting setting. No server, no personal data.
Reference laptop: MacBook Pro, M4 Pro, 16-core GPU, 24 GB.

**Scale/Scope**: One screen, 8 user stories, up to 200 buildings, about 70 aftershocks per run

## Constitution Check

*Checked before research and again after design. Result: pass, with one conditional gate.*

| Principle | How the design meets it | Status |
|---|---|---|
| I. Scientific Honesty | Every effect has an Explanation, enforced by a test. Enlargement and compressed time are always displayed. | Pass |
| II. Deterministic Simulation | `src/sim/` has no rendering, clock or unseeded randomness, enforced by an import test. | Pass |
| III. Validation | Reference values were fixed in research.md before implementation. The waveform is labelled illustrative. | Pass |
| IV. Measured Performance | The spike comes first and sets the default quality. `npm run bench` repeats the measurement. | Conditional on spike |
| V. Visual Craft | Frame review, independent critique and an improvement pass are separate tasks. | Pass |
| VI. Simplicity | No UI framework, state library, physics engine, audio library or learned denoiser. | Pass |

Dependency justification: three provides rendering, three-mesh-bvh the ray traversal needed for FR-031,
and three-gpu-pathtracer the paused image for FR-032. Writing these ourselves would be far larger.

## Project Structure

### Documentation (this feature)

```text
specs/001-earthquake-sandbox/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── simulation-api.md
│   └── ui.md
├── checklists/requirements.md
└── tasks.md             # Created by /speckit-tasks
```

### Source Code (repository root)

```text
index.html
src/
├── main.ts              # Connects the parts
├── playback.ts          # Phases, speed, pause and the only simulated clock
├── sim/                 # Pure simulation core
│   ├── scenario.ts
│   ├── waves.ts
│   ├── fault.ts
│   ├── ground-motion.ts
│   ├── record.ts
│   ├── building.ts
│   ├── aftershocks.ts
│   └── random.ts
├── view/                # Reads simulation results
│   ├── scene.ts
│   ├── crust.ts
│   ├── waves.ts
│   ├── city.ts
│   ├── camera.ts
│   └── lighting/        # simple, ray-traced playback, path-traced still
├── audio/
└── ui/                  # Controls, seismograph, explanations, Turkish text
spike/                   # Ray tracing measurement, removed after the decision is recorded
tests/
├── unit/
├── e2e/
└── bench/
```

**Structure Decision**: One project. Dependencies point from `view`, `audio` and `ui` to `sim`, never
back.

## Delivery Order

1. **Spike**: Measure ray tracing against the research.md gates, record the results and choose the
   default quality. A no-go returns to the owner.
2. **Foundation**: Simulation core with reference tests, playback clock, basic scene.
3. **Stories 1 to 6** in priority order with simple lighting, each verified in the running app.
4. **Story 7**: Ray-traced playback and paused image, using the spike's findings.
5. **Story 8**: Sound.
6. **Quality pass**: Frame review, independent critique, one improvement pass, full quickstart.

Shared rule from the start: traced geometry moves only through object transforms or CPU-written
vertices, so Story 7 does not force a rewrite of the scene.

## Risks

| Risk | Response |
|---|---|
| Playback misses 60 fps with ray tracing | Step-down order in research.md section 4 |
| Path tracer is unstable or breaks on update | Exact versions, isolated in `view/lighting/` |
| Shader preparation delays the first pause | Prepare in the background after the page is ready, and measure it in the spike |
| Half-resolution rays flicker on moving buildings | Consecutive-frame review in the spike |
| Enlarged motion misleads learners | Factors always displayed, explanations on request |

## Complexity Tracking

No violations.
