# Feature Specification: Interactive Earthquake Sandbox

**Feature Branch**: `feat/earthquake-sandbox`

**Created**: 2026-12-22

**Status**: Superseded by `002-seismic-protection`

**Input**: User description: "Interactive scientific earthquake sandbox in the browser. The user sets magnitude, depth and epicentral distance, then watches one continuous 3D scene: a cross-section of the crust with a locked fault, stress accumulating, sudden rupture, P waves, S waves and surface waves travelling at different speeds, a small city on the surface shaking with buildings responding by distance and height, then aftershocks. Users can pause, change speed, replay, orbit the camera and move between underground and surface views. A live seismograph shows arrivals at a chosen station. Every effect is labelled calculated, approximated or illustrative. Building collapse/destruction and real-world locations are out of scope for this first feature."

**Amendment (2026-12-22)**: User request: add sound, make it 3D, and use beautiful ray-traced lighting.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Run an earthquake and watch the waves (Priority: P1)

A curious learner picks a magnitude, depth and city distance, starts the earthquake and watches
stress build on a locked fault, the fault slip, and P, S and surface waves spread through a
cross-section of the crust and reach the city at different times.

**Why this priority**: This is the core explanation of how an earthquake works. It is useful alone.

**Independent Test**: Start a scenario with default settings, and compare the displayed arrival times
at the city with values computed independently from the distances and wave speeds shown.

**Acceptance Scenarios**:

1. **Given** the sandbox has just opened, **When** the user starts without changing anything, **Then**
   a complete default scenario plays from locked fault to surface-wave arrival.
2. **Given** a running scenario, **When** the fault ruptures, **Then** P, S and surface waves are
   distinguishable by both colour and a non-colour cue, and arrive at the city in that order.
3. **Given** a finished scenario, **When** the user increases the city distance and runs it again,
   **Then** all arrivals are later and the gap between P and S arrivals is longer.
4. **Given** a finished scenario, **When** the user raises only the magnitude and runs it again,
   **Then** ground motion at the city is stronger and arrival times are unchanged.
5. **Given** stress is accumulating, **When** the user looks at the time display, **Then** it states
   that this phase is time-compressed.

---

### User Story 2 - Explore time and space (Priority: P2)

The learner pauses at an interesting moment, slows time, looks around, moves between underground and
surface views, and replays the same earthquake.

**Why this priority**: Control over time and viewpoint turns a film into a sandbox.

**Independent Test**: Pause during wave travel, change view, resume, replay, and confirm the same
events occur at the same simulated times.

**Acceptance Scenarios**:

1. **Given** waves are travelling, **When** the user pauses, **Then** all simulated motion stops and
   the camera can still be moved.
2. **Given** any moment in a scenario, **When** the user switches between underground and surface
   views, **Then** the view moves continuously and simulated time is unaffected by the switch.
3. **Given** a finished scenario, **When** the user replays it at a different speed, **Then** every
   event occurs at the same simulated time as before.
4. **Given** a scenario is in progress, **When** the user restarts it, **Then** it returns to the
   locked fault with the same settings.

---

### User Story 3 - Read the seismograph (Priority: P3)

The learner places a station on the surface and watches a live seismograph record the P, S and
surface-wave arrivals there.

**Why this priority**: It connects the visible waves to the evidence scientists actually use.

**Independent Test**: Place a station at a known distance and check that marked arrivals match the
moments the waves visibly reach it.

**Acceptance Scenarios**:

1. **Given** a scenario is playing, **When** a wave reaches the station, **Then** the trace responds
   and the arrival is marked with its wave type and simulated time.
2. **Given** a scenario has finished, **When** the user moves the station, **Then** the full trace for
   the new location appears without running the scenario again.
3. **Given** two stations at different distances have been viewed in turn, **When** the user compares
   their readings, **Then** the farther one shows a longer gap between P and S arrivals.

---

### User Story 4 - Compare how buildings respond (Priority: P4)

The learner views the city and sees that buildings of different heights respond differently to the
same shaking, and selects one to learn why.

**Why this priority**: It links ground motion to its human consequence, but relies on Story 1.

**Independent Test**: Select a low and a tall building in the same scenario and compare their natural
period and peak movement with independently calculated values.

**Acceptance Scenarios**:

1. **Given** the city is shaking, **When** the user watches buildings of different heights, **Then**
   they sway at visibly different rhythms consistent with their stated natural periods.
2. **Given** any building, **When** the user selects it, **Then** its height, natural period, current
   movement and peak movement are shown with units.
3. **Given** building movement is exaggerated for visibility, **When** it is displayed, **Then** the
   exaggeration factor is shown.
4. **Given** the strongest supported earthquake, **When** shaking peaks, **Then** buildings sway but
   do not break, and the display says that damage is not modelled.

---

### User Story 5 - Know what to trust (Priority: P5)

The learner or teacher checks whether something on screen is calculated, approximated or
illustrative, and reads the assumption and source behind it.

**Why this priority**: It makes the sandbox usable in teaching. Labels accompany each earlier story;
this story adds the complete explanation in one place.

**Independent Test**: List every visible effect and value and confirm each has a classification and
an explanation.

**Acceptance Scenarios**:

1. **Given** any visible effect or value, **When** the user asks about it, **Then** its
   classification, a plain-language explanation and its source or assumption are shown.
2. **Given** the sandbox is open, **When** the user looks for its limits, **Then** a statement that it
   is educational and not a prediction or safety tool is easy to find.

---

### User Story 6 - Watch aftershocks (Priority: P6)

After the main earthquake, the learner sees smaller aftershocks around the fault, becoming less
frequent with time.

**Why this priority**: It completes the story but is not needed to understand the main event.

**Independent Test**: Run the same scenario twice, compare the aftershock lists, and check their sizes
and timing against the stated rules.

**Acceptance Scenarios**:

1. **Given** surface waves have passed, **When** the aftershock phase begins, **Then** the display
   states that time is compressed and aftershocks appear near the fault.
2. **Given** the same settings and sequence number, **When** the scenario is replayed, **Then** the
   aftershocks are identical.
3. **Given** a finished scenario, **When** the user requests a new sequence, **Then** a different
   sequence following the same rules appears.

---

### User Story 7 - See it in ray-traced light (Priority: P7)

The learner sees the crust, waves and city in rich, natural light, and can pause to let the scene
resolve into a high-quality ray-traced image.

**Why this priority**: It makes the sandbox striking, but builds on scenes from the earlier stories.
Basic good lighting is part of every story.

**Independent Test**: Pause underground and at the surface, and check that shadows, reflections and
indirect light are ray traced and that the image settles without visible noise.

**Acceptance Scenarios**:

1. **Given** a scenario is playing with ray tracing on, **When** the user watches it, **Then**
   ray-traced light effects are visible and playback stays within the performance target.
2. **Given** a paused scene, **When** the camera stays still, **Then** the image refines into a fully
   ray-traced view, and moving the camera responds immediately.
3. **Given** a device that cannot run ray tracing, **When** the sandbox opens, **Then** simpler
   lighting is used, the user is told, and simulated results are unchanged.

---

### User Story 8 - Hear the earthquake (Priority: P8)

The learner hears stress creaking in the rock, the rupture, and a rumble that follows the shaking at
the station.

**Why this priority**: Sound adds impact and reinforces arrivals, but no explanation depends on it.

**Independent Test**: Play a scenario with sound on and compare the loudness over time with the
seismograph trace.

**Acceptance Scenarios**:

1. **Given** sound is on, **When** each wave reaches the station, **Then** the rumble changes in step
   with the seismograph trace.
2. **Given** a scenario is playing, **When** the user pauses, slows or replays it, **Then** the sound
   follows simulated time.
3. **Given** any moment, **When** the user mutes the sound, **Then** it stops at once and nothing
   needed to understand the scene is lost.

### Edge Cases

- **Extreme settings**: Every combination at the ends of the allowed ranges plays to completion, with
  no missing arrivals or unreadable displays.
- **Invalid entry**: Values outside a range are not accepted, and the allowed range is shown.
- **Settings changed mid-scenario**: The current scenario is unaffected. The user is told that changes
  apply on the next run.
- **Nearly simultaneous arrivals**: At short distances, overlapping arrival labels stay readable.
- **Weak shaking**: When motion at the city is too small to see, the display says so instead of
  appearing broken.
- **Tab hidden or device paused**: The scenario pauses and resumes at the same simulated time.
- **Reduced-motion preference**: Camera shake and flashing start disabled.
- **Slow device**: Visual detail is reduced before simulated results or timing are affected.
- **Unsupported browser**: A clear message explains what is needed instead of a blank page.

## Requirements *(mandatory)*

### Functional Requirements

**Scenario setup**

- **FR-001**: Users MUST be able to set magnitude from 4.0 to 7.5, focal depth from 5 to 30 km, and
  distance from epicentre to city from 10 to 150 km.
- **FR-002**: The sandbox MUST open with valid default settings that can be started in one action.
- **FR-003**: The sandbox MUST reject out-of-range values and show the allowed range.
- **FR-004**: Setting changes made during a scenario MUST apply only to the next run, and the sandbox
  MUST say so.

**Earthquake sequence**

- **FR-005**: Each scenario MUST show, in order, a locked fault, accumulating stress, rupture, wave
  travel, city shaking and aftershocks within one continuous scene.
- **FR-006**: P, S and surface waves MUST travel at distinct speeds, and those speeds MUST be shown.
- **FR-007**: Arrival times MUST follow from the wave speeds and the path from the earthquake source to
  the observed location, including focal depth for P and S waves.
- **FR-008**: Ground-motion strength MUST increase with magnitude and decrease with distance from the
  source, following a published relationship.
- **FR-009**: The relative strength of surface waves MUST decrease as focal depth increases.
- **FR-010**: Aftershocks MUST follow published rules for size and for decreasing frequency with time,
  and MUST be reproducible from a visible sequence number.

**Time and view**

- **FR-011**: Users MUST be able to start, pause, resume, restart and replay a scenario.
- **FR-012**: Users MUST be able to choose among at least four wave-phase playback speeds, including
  real time and one slower than real time.
- **FR-013**: The current simulated time and its relation to real time MUST always be visible.
- **FR-014**: Users MUST be able to orbit and zoom the camera at any time, including while paused, and
  return to a default view.
- **FR-015**: Users MUST be able to move between underground and surface views through a continuous
  transition.
- **FR-016**: The same settings and sequence number MUST produce the same results on every run,
  regardless of playback speed or device speed.

**Seismograph**

- **FR-017**: Users MUST be able to place one station on the surface anywhere between the epicentre and
  the farthest visible point. It starts at the city.
- **FR-018**: The seismograph MUST show ground motion at the station against simulated time, with units,
  and mark P, S and surface-wave arrivals.
- **FR-019**: Moving the station MUST update the trace for the new location without a new run.

**City**

- **FR-020**: The city MUST include buildings of at least four clearly different heights, from low-rise
  to high-rise.
- **FR-021**: Each building's movement MUST depend on the ground motion at its location and on its own
  natural period, which MUST depend on its height.
- **FR-022**: Users MUST be able to select a building to see its height, natural period, current
  movement and peak movement.
- **FR-023**: Buildings MUST NOT collapse or show damage, and the sandbox MUST state that damage is not
  modelled.

**Honesty and accessibility**

- **FR-024**: Every visible effect and value MUST be classified as calculated, approximated or
  illustrative, with an explanation and a source or stated assumption.
- **FR-025**: Any exaggerated movement, distorted scale or compressed time MUST be disclosed on screen
  while in effect.
- **FR-026**: The sandbox MUST state that it is educational and not a prediction, hazard assessment or
  safety tool.
- **FR-027**: Wave types and stress levels MUST be distinguishable without relying on colour.
- **FR-028**: Users MUST be able to turn off camera shake and flashing, and both MUST start off when the
  user's device requests reduced motion.
- **FR-029**: All controls except free camera movement MUST be usable by keyboard.

**Lighting and 3D**

- **FR-030**: The crust, fault, waves, terrain and city MUST be three-dimensional and remain convincing
  from every camera position the user can reach.
- **FR-031**: The sandbox MUST offer ray-traced shadows, reflections and indirect light during playback
  on capable devices.
- **FR-032**: When the scene is paused and the camera is still, the image MUST refine progressively to a
  fully ray-traced result.
- **FR-033**: Users MUST be able to choose lighting quality, including a setting without ray tracing.
  Unsupported devices MUST fall back to that setting with a visible notice.
- **FR-034**: Lighting quality MUST NOT change simulated results or make waves, stress levels or labels
  harder to distinguish.

**Sound**

- **FR-035**: The sandbox MUST provide sound for stress build-up, rupture, shaking and aftershocks.
- **FR-036**: Shaking sound MUST be driven by the ground motion at the station. The sandbox MUST disclose
  that it is shifted into the audible range and is not what a person there would hear.
- **FR-037**: Sound MUST follow simulated time through pause, speed changes and replay.
- **FR-038**: Users MUST be able to mute and set volume. Sound MUST NOT start before the user's first
  action, and all information it conveys MUST also be available visually.

### Key Entities

- **Scenario**: One earthquake setup: magnitude, focal depth, city distance and aftershock sequence
  number. It fully determines the result.
- **Fault**: The locked surface that accumulates stress and slips. It has a position, size and slip
  amount related to magnitude.
- **Wave**: A P, S or surface wave with a speed, a strength and an arrival time at any location.
- **Station**: A surface location with its ground-motion record and marked arrivals.
- **Building**: A city structure with a location, height, natural period and movement over time.
- **Aftershock**: A smaller later earthquake with a time, location and magnitude, tied to a scenario.
- **Explanation**: The classification, description and source for one visible effect or value.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user can start a complete earthquake within 10 seconds of the sandbox
  becoming ready.
- **SC-002**: At 20 test locations across the allowed ranges, displayed P, S and surface-wave arrival
  times are within 1% of independently calculated values.
- **SC-003**: Peak ground motion is within 5% of the chosen published relationship at 20 combinations of
  magnitude, depth and distance.
- **SC-004**: Building peak movement is within 5% of an independent reference calculation for every
  building height in the city.
- **SC-005**: Ten repeated runs with the same settings, at different playback speeds, give identical
  arrival times, peak values and aftershocks.
- **SC-006**: On the reference laptop, with ray tracing at its default setting, the view updates at least 60 times per second on average and
  never below 30 during a full default scenario at 1080p.
- **SC-007**: The sandbox is ready to use within 5 seconds on the reference laptop with a 50 Mbps
  connection.
- **SC-008**: All 8 combinations of minimum and maximum magnitude, depth and distance play to completion
  without errors.
- **SC-009**: 100% of visible effects and values have a classification and an explanation.
- **SC-010**: In a trial with at least 5 people who are not specialists, at least 4 can explain
  afterwards why P waves arrive before S waves and what a longer gap between them means.

- **SC-011**: On the reference laptop at 1080p, a paused still view settles to a fully ray-traced image
  without distracting noise within 10 seconds.
- **SC-012**: Sound changes for wave arrivals occur within 0.1 seconds of the matching seismograph mark
  at real-time speed.
- **SC-013**: Simulated results are identical at every lighting-quality setting.

## Assumptions

- The audience is curious adults, students and teachers without seismology training.
- The interface is in Turkish, with standard scientific symbols and SI units.
- The first version targets desktop browsers with a mouse or trackpad. Phones are out of scope.
- The reference laptop is the project owner's Apple Silicon Mac. The exact model is recorded in the
  plan.
- The crust is simplified to uniform material with constant wave speeds and a flat surface. Wave
  bending, reflections and local soil effects are not modelled.
- Arrival times treat the earthquake as starting at one point, even though large faults rupture over
  tens of kilometres. This is disclosed as an approximation.
- Close to a deep earthquake, surface waves have not yet separated from S waves. There they are shown
  arriving together, and the display says so.
- Stress accumulation and aftershocks cover years and days, so they are shown in compressed time. Wave
  travel can be watched in real time.
- One generic fault type is shown. Choosing among fault types is out of scope.
- During playback, ray tracing covers selected light effects at reduced detail to stay responsive. The
  full-quality ray-traced image appears when paused.
- Sounds are generated by the sandbox rather than recorded.
- Out of scope: building damage or collapse, real places or historical earthquakes, tsunamis,
  landslides, music, narration, accounts, saved scenarios and sharing.
