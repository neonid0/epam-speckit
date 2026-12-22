# Tasks: Interactive Earthquake Sandbox

**Input**: Design documents from `/specs/001-earthquake-sandbox/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required. Constitution Principle III and quality gate 4 demand automated validation, so each
test task precedes its implementation and must fail first.

**Organization**: Tasks are grouped by user story. The constitution requires each story to work end to
end before the next begins, so stories run in order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Different files and no dependency on an unfinished task in the same group
- **[Story]**: User story from spec.md

---

## Phase 1: Setup

**Purpose**: A project that builds, plus the ray tracing decision

- [ ] T001 Create `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts` and `.gitignore`, with exact versions from plan.md and the scripts named in quickstart.md
- [ ] T002 [P] Configure Vitest in `vitest.config.ts` and Playwright in `playwright.config.ts`, with separate `e2e` and `bench` projects and headed Chrome for `bench`
- [ ] T003 Build the spike scene from research.md section 4 in `spike/index.html` and `spike/scene.ts`: 200 instanced buildings swayed by shear matrices, terrain, crust, reflective windows and three wave shells
- [ ] T004 Add half-resolution traced sun shadows, reflections and one-bounce indirect light with denoising to `spike/playback.ts`, using `BVHComputeData`, with a switch for each effect
- [ ] T005 [P] Add the paused path-traced image to `spike/paused.ts` using `WebGPUPathTracer`, recording preparation time and time to a settled image
- [ ] T006 Write `tests/bench/spike.spec.ts` to measure every gate in research.md section 4 for three cameras, three runs each, rejecting software adapters and saving frames
- [ ] T007 Run the spike on the reference laptop, inspect consecutive frames, apply the step-down order if needed, and record measurements, chosen defaults and the go/no-go result in `specs/001-earthquake-sandbox/spike-results.md`

**⛔ Gate**: On a no-go, stop and ask the owner. Do not start Phase 2.

---

## Phase 2: Foundational

**Purpose**: Simulation, clock and shell used by every story

### Tests

- [ ] T008 [P] Write scenario validation tests, including non-finite and boundary input, in `tests/unit/scenario.test.ts`
- [ ] T009 [P] Write wave tests in `tests/unit/waves.test.ts`: speeds, 20 arrival cases within 1% (SC-002), merged surface waves, and front radii that agree with arrivals within 0.01 s
- [ ] T010 [P] Write ground-motion tests in `tests/unit/ground-motion.test.ts`: the reference table in research.md section 7 and 20 combinations within 5% (SC-003)
- [ ] T011 [P] Write record tests in `tests/unit/record.test.ts`: peak scaling, component ratio at the epicentre, no drift, surface-wave share falling with depth (FR-009), and the 50 ms limit
- [ ] T012 [P] Write fault tests in `tests/unit/fault.test.ts`: size, slip, extrapolation flag and no rupture above the surface
- [ ] T013 [P] Write `tests/unit/sim-purity.test.ts` to fail on forbidden imports, clock access or `Math.random` in `src/sim/`
- [ ] T014 [P] Write playback tests in `tests/unit/playback.test.ts`: phase order, pause, speed, restart and identical results at different frame rates (SC-005)

### Implementation

- [ ] T015 [P] Implement `parseScenario` in `src/sim/scenario.ts` per data-model.md `Scenario.magnitude`, data-model.md `Scenario.depthKm`, data-model.md `Scenario.cityDistanceKm` and data-model.md `Scenario.sequence`
- [ ] T016 [P] Implement the seeded generator in `src/sim/random.ts`
- [ ] T017 Implement wave speeds, arrivals and `waveRadii` in `src/sim/waves.ts` (depends on T015)
- [ ] T018 [P] Implement fault size and slip in `src/sim/fault.ts` (depends on T015)
- [ ] T019 [P] Implement PGA and PGV in `src/sim/ground-motion.ts` (depends on T015)
- [ ] T020 Implement `groundRecord` and `sampleGround` in `src/sim/record.ts` per research.md section 8, data-model.md `GroundRecord.distanceKm` and data-model.md `GroundRecord.dtS` (depends on T017, T019)
- [ ] T021 Implement `simulate` in `src/sim/index.ts` as defined in contracts/simulation-api.md, with buildings and aftershocks empty until their stories (depends on T018, T020)
- [ ] T022 Implement the simulated clock and phases in `src/playback.ts` per data-model.md `Playback.phase`, data-model.md `Playback.speed` and data-model.md `Playback.view`, pausing when the tab is hidden
- [ ] T023 [P] Create the Turkish text file `src/ui/text.ts` and the explanation registry `src/ui/explanations.ts` per data-model.md `Explanation.classification`
- [ ] T024 [P] Create the renderer and scene shell in `src/view/scene.ts`, including the WebGL2 fallback, the unsupported-browser message, resize handling and the no-vertex-shader-displacement rule from plan.md
- [ ] T025 [P] Implement simple lighting with sky, sun and shadow maps in `src/view/lighting/simple.ts`
- [ ] T026 Connect the clock, scene and test hook from contracts/ui.md in `src/main.ts` and `src/test-hook.ts`, and confirm that the hook is absent from production builds

**Checkpoint**: All unit tests pass and an empty lit scene renders in the browser.

---

## Phase 3: User Story 1 - Run an earthquake and watch the waves (P1) 🎯 MVP

**Goal**: Set up an earthquake and watch stress, rupture and three wave types reach the city.

**Independent Test**: Run the default scenario and compare displayed arrivals with 10.0, 17.4 and 18.6 s.

- [ ] T027 [US1] Write `tests/e2e/run.spec.ts` for the five US1 acceptance scenarios, rejected input, settings changed during a run, and the eight extreme combinations (SC-008)
- [ ] T028 [P] [US1] Build the 3D crust section, terrain, layers and fault with locked, stressed and slipped states in `src/view/crust.ts`, with a non-colour stress cue
- [ ] T029 [P] [US1] Draw P, S and surface fronts from `waveRadii` in `src/view/waves.ts`, each with its own colour and pattern
- [ ] T030 [P] [US1] Place the city with at least four height classes at the chosen distance in `src/view/city.ts`, moving with the ground record
- [ ] T031 [P] [US1] Build the settings form and start control in `src/ui/controls.ts`, with ranges, errors and the next-run notice
- [ ] T032 [P] [US1] Build the status display in `src/ui/status.ts`: phase, simulated time, compression, wave speeds, arrivals, PGA, enlargement factors, weak-motion notice and educational disclaimer
- [ ] T033 [US1] Add a default camera that keeps the fault and city readable at every distance in `src/view/camera.ts`
- [ ] T034 [US1] Connect the story in `src/main.ts` and add its entries to `src/ui/explanations.ts` (depends on T028 to T033)
- [ ] T035 [US1] Run `tests/e2e/run.spec.ts`, exercise the story in Chrome, inspect frames from every phase, and fix what fails in `src/view/` and `src/ui/`

**Checkpoint**: The MVP can be demonstrated.

---

## Phase 4: User Story 2 - Explore time and space (P2)

**Goal**: Pause, change speed, replay, look around and change view.

**Independent Test**: Pause during wave travel, change view, resume and replay. Events keep their
simulated times.

- [ ] T036 [US2] Write `tests/e2e/explore.spec.ts` for the four US2 acceptance scenarios, keyboard shortcuts and hidden-tab pause
- [ ] T037 [P] [US2] Add pause, restart, replay and the four speeds to `src/ui/transport.ts`
- [ ] T038 [P] [US2] Add orbit, zoom, limits, reset and a continuous underground-surface transition to `src/view/camera.ts`
- [ ] T039 [US2] Add the shortcuts from contracts/ui.md in `src/ui/keyboard.ts`, ignored while a field has focus (depends on T037, T038)
- [ ] T040 [US2] Connect in `src/main.ts`, run `tests/e2e/explore.spec.ts`, and check every reachable camera position in Chrome

**Checkpoint**: Stories 1 and 2 work together.

---

## Phase 5: User Story 3 - Read the seismograph (P3)

**Goal**: Place a station and read its live trace.

**Independent Test**: Marked arrivals match the moments the fronts visibly reach the station.

- [ ] T041 [US3] Write `tests/e2e/station.spec.ts` for the three US3 acceptance scenarios and readable labels when arrivals nearly coincide
- [ ] T042 [P] [US3] Draw the trace with units and arrival marks, including the merged label, in `src/ui/seismograph.ts`
- [ ] T043 [P] [US3] Add a station that can be dragged or moved by keyboard in `src/view/station.ts` and `src/ui/station.ts`, limited per data-model.md `Station.distanceKm`
- [ ] T044 [US3] Connect in `src/main.ts`, add entries to `src/ui/explanations.ts`, run `tests/e2e/station.spec.ts` and check the story in Chrome

**Checkpoint**: Stories 1 to 3 work together.

---

## Phase 6: User Story 4 - Compare how buildings respond (P4)

**Goal**: Buildings sway at their own rhythm, and selecting one explains why.

**Independent Test**: A 6 m and a 100 m building show periods of about 0.23 s and 2.94 s, with correct
peak movement.

- [ ] T045 [P] [US4] Write `tests/unit/building.test.ts`: both closed-form values in research.md section 9, and peaks within 5% of a separate fine-step integration for every height (SC-004)
- [ ] T046 [P] [US4] Write `tests/e2e/city.spec.ts` for the four US4 acceptance scenarios
- [ ] T047 [US4] Implement the oscillator and roof displacement in `src/sim/building.ts` per data-model.md `Building.heightM`, and add buildings to `src/sim/index.ts` (depends on T045)
- [ ] T048 [P] [US4] Sway buildings by shear matrices, with a displayed factor, in `src/view/city.ts` (depends on T047)
- [ ] T049 [P] [US4] Add selection by pointer and keyboard, with a details panel and the no-damage notice, in `src/ui/building-panel.ts` (depends on T047)
- [ ] T050 [US4] Connect in `src/main.ts`, add entries to `src/ui/explanations.ts`, run both test files and check the strongest scenario in Chrome

**Checkpoint**: Stories 1 to 4 work together.

---

## Phase 7: User Story 5 - Know what to trust (P5)

**Goal**: Every effect and value has a classification, explanation and source.

**Independent Test**: List every visible effect and value and find an explanation for each.

- [ ] T051 [P] [US5] Write `tests/unit/explanations.test.ts` and `tests/e2e/trust.spec.ts` to fail when any visible effect or value lacks a complete explanation (SC-009)
- [ ] T052 [US5] Build the explanation panel and classification badges in `src/ui/explanation-panel.ts`, usable by keyboard
- [ ] T053 [US5] Complete sources, assumptions and limits from research.md in `src/ui/explanations.ts`, run both test files and check the story in Chrome

**Checkpoint**: Stories 1 to 5 work together.

---

## Phase 8: User Story 6 - Watch aftershocks (P6)

**Goal**: A reproducible aftershock sequence follows the main event.

**Independent Test**: Equal settings give equal sequences, and a new sequence number gives a different one.

- [ ] T054 [P] [US6] Write `tests/unit/aftershocks.test.ts`: the reference probability and expected count in research.md section 10, size and time distributions over many seeds, the magnitude cap and reproducibility
- [ ] T055 [P] [US6] Write `tests/e2e/aftershocks.spec.ts` for the three US6 acceptance scenarios
- [ ] T056 [US6] Implement sequences in `src/sim/aftershocks.ts` and add them to `src/sim/index.ts` (depends on T054)
- [ ] T057 [P] [US6] Draw aftershocks around the fault in `src/view/aftershocks.ts` (depends on T056)
- [ ] T058 [P] [US6] Add the compressed-time display, sequence number and new-sequence control in `src/ui/aftershocks.ts` (depends on T056)
- [ ] T059 [US6] Connect in `src/main.ts`, add entries to `src/ui/explanations.ts`, run both test files and check the story in Chrome

**Checkpoint**: The full earthquake sequence works.

---

## Phase 9: User Story 7 - See it in ray-traced light (P7)

**Goal**: Ray-traced light during playback and a refined image when paused.

**Independent Test**: Pause underground and at the surface. Shadows, reflections and indirect light
settle without visible noise within 10 s.

- [ ] T060 [US7] Write `tests/e2e/lighting.spec.ts` for the three US7 acceptance scenarios and identical results at every lighting setting (SC-013)
- [ ] T061 [US7] Implement playback effects in `src/view/lighting/playback.ts` with the defaults recorded in `spike-results.md`, drawing wave shells after compositing
- [ ] T062 [P] [US7] Implement the paused image in `src/view/lighting/still.ts`, with background preparation and an immediate return to raster when anything moves
- [ ] T063 [US7] Add selection, automatic detail reduction, fallback and notice in `src/view/lighting/index.ts` and `src/ui/preferences.ts` per data-model.md `Preferences.lighting` (depends on T061, T062)
- [ ] T064 [US7] Write `tests/bench/app.spec.ts` for SC-006, SC-007 and SC-011, run it on the reference laptop and record results in `specs/001-earthquake-sandbox/performance.md`
- [ ] T065 [US7] Inspect still and consecutive frames for noise, ghosting and detached shadows, check that waves and labels stay distinct (FR-034), and fix defects in `src/view/lighting/`
- [ ] T066 [US7] Remove `spike/` and `tests/bench/spike.spec.ts`, keeping `spike-results.md`

**Checkpoint**: Performance targets are met with ray tracing on.

---

## Phase 10: User Story 8 - Hear the earthquake (P8)

**Goal**: Sound follows the earthquake and simulated time.

**Independent Test**: Loudness follows the seismograph trace and stops when paused or muted.

- [ ] T067 [P] [US8] Write `tests/unit/audio-levels.test.ts` for the mapping from ground record to level and `tests/e2e/sound.spec.ts` for the three US8 acceptance scenarios and SC-012
- [ ] T068 [US8] Implement stress, rupture, shaking and aftershock sounds in `src/audio/engine.ts` and `src/audio/levels.ts`, starting only after a user action
- [ ] T069 [P] [US8] Add mute and volume to `src/ui/preferences.ts` per data-model.md `Preferences.volume`, and the audible-range disclosure to `src/ui/explanations.ts`
- [ ] T070 [US8] Connect in `src/main.ts`, run both test files and check pause, speed, replay and mute in Chrome

**Checkpoint**: All stories work.

---

## Phase 11: Polish and Cross-Cutting

- [ ] T071 [P] Add limited camera shake and flashing, a switch for each and reduced-motion defaults in `src/view/effects.ts` and `src/ui/preferences.ts`, tested in `tests/e2e/accessibility.spec.ts`
- [ ] T072 [P] Check keyboard access, contrast and colour-independent cues across `src/ui/`, extending `tests/e2e/accessibility.spec.ts` (FR-027, FR-029)
- [ ] T073 Review captured frames from every phase and view, and fix the weakest elements in `src/view/`
- [ ] T074 Obtain a critique from a reviewer who did not build the work, save it in `specs/001-earthquake-sandbox/critique.md`, and complete one improvement pass
- [ ] T075 [P] Write `README.md` with setup, scope, scientific limits and attributions
- [ ] T076 Rerun every command and manual scenario in quickstart.md after the final changes, and record results and anything unverified in `specs/001-earthquake-sandbox/validation.md`
- [ ] T077 Support the owner in the five-person trial for SC-010, also timing how long each first start takes (SC-001), and record the outcome in `specs/001-earthquake-sandbox/validation.md` (needs people)

---

## Dependencies & Execution Order

```text
Setup and spike (T001–T007) → GATE → Foundation (T008–T026)
  → US1 → US2 → US3 → US4 → US5 → US6 → US7 → US8 → Polish
```

- **Technical dependencies**: US2, US3, US4, US6, US7 and US8 need the scene from US1. US8 also needs
  the station from US3. US5 covers whatever earlier stories have added.
- **Later stories** add their own explanations, and T051 catches any omission.
- **Within a story**: Tests first, then simulation, view and interface, connection, and verification.
- `src/main.ts` and `src/ui/explanations.ts` are shared, so only one task edits them at a time.

## Parallel Opportunities

| Group | Tasks |
|---|---|
| Foundation tests | T008 to T014 |
| Foundation shell | T023, T024, T025 |
| US1 | T028 to T032 |
| US2 | T037, T038 |
| US3 | T042, T043 |
| US4 | T045 with T046, then T048 with T049 |
| US6 | T054 with T055, then T057 with T058 |

US5 has one build path. In US7, T062 can run beside T061. In US8, T069 can run beside T068.

## Implementation Strategy

1. **Spike first**: T001 to T007 settle the largest risk before product code exists.
2. **MVP**: T008 to T035 deliver a complete explanation of an earthquake with simple lighting.
3. **Increments**: Add one story at a time and keep all earlier tests passing.
4. **Finish**: Ray tracing and sound come after correct behaviour, followed by the quality pass.

## Notes

- Mark a task complete only after its check has actually run.
- Never widen a tolerance to make a test pass (Principle III).
- Commit only when the owner asks.
