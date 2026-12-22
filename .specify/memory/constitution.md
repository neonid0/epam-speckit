# Earthquake Sandbox Constitution

## Core Principles

### I. Scientific Honesty

- Every visual effect that represents a physical quantity MUST be driven by simulation state, never
  by an unrelated animation.
- Every displayed effect or value MUST be classified as calculated, approximated or illustrative,
  and users MUST be able to see that classification.
- Physical quantities MUST carry units. Constants and formulas MUST cite a source.
- Exaggerated scale or altered time MUST be disclosed on screen while it is in effect.
- The product MUST NOT present its output as a prediction, hazard assessment or safety advice.

**Rationale**: A convincing picture of wrong physics teaches the wrong thing.

### II. Deterministic Simulation, Separate from Rendering

- Simulation code MUST run and be tested without a renderer or browser display.
- Identical inputs MUST produce identical simulation results, independent of frame rate.
- Rendering MUST only read simulation state and MUST NOT modify it.
- Any randomness MUST come from a recorded seed.

**Rationale**: Determinism makes replay, comparison and automated testing possible.

### III. Validation Against References (NON-NEGOTIABLE)

- Each physical model MUST have automated tests comparing it with published values or closed-form
  solutions, with the tolerance stated in the test.
- The reference and tolerance MUST be chosen before the result is known. A tolerance MUST NOT be
  widened only to make a test pass.
- A model that misses its tolerance MUST be fixed or relabelled as illustrative.

**Rationale**: Plausible-looking motion is not evidence of correctness.

### IV. Measured Real-Time Performance

- Every feature specification MUST state its performance targets and the reference hardware.
- Performance claims MUST come from measurements of the running application.
- When the budget is exceeded, visual detail MUST be reduced before simulation accuracy.

**Rationale**: A sandbox that stutters cannot be explored.

### V. Visual Craft Through Iteration

- The first working version MUST be treated as a draft.
- Visual work MUST be reviewed from rendered frames, including consecutive frames for flicker and
  discontinuity, and the weakest element fixed first.
- Before completion, a reviewer who did not build the work MUST critique it, followed by one more
  improvement pass.
- Visual refinement MUST NOT break Principles I–IV.

**Rationale**: Visual quality comes from looking at the output, not from reading the code.

### VI. Simplicity and Scope Discipline

- Work MUST trace to a requirement in the active specification.
- The simplest model that meets the stated accuracy MUST be preferred.
- New dependencies and abstractions MUST be justified in the plan.

**Rationale**: Unrequested features dilute the effort available for correctness and polish.

## Technical and Content Constraints

- The product MUST run in a current desktop browser without installation or an account.
- It MUST NOT collect personal data.
- Colour MUST NOT be the only way to distinguish wave types, stress levels or warnings.
- Flashing and camera shake MUST be limited, and users MUST be able to disable them.
- Third-party data and assets MUST have a compatible licence and be attributed.

## Development Workflow and Quality Gates

1. Work proceeds through specification, plan, tasks, implementation and convergence. Each artifact is
   reviewed before the next begins.
2. The plan MUST include a constitution check covering every principle.
3. One complete user story MUST work end to end before the next is started.
4. A story is done only when its automated tests pass and its flows, including edge cases, have been
   exercised in the running application.
5. Anything that could not be verified MUST be reported as unverified.

## Governance

- This constitution takes precedence over other project practices.
- Amendments MUST be made in this file, state their reason and be approved by the project owner.
- Versioning is semantic: MAJOR for removed or redefined principles, MINOR for added principles or
  materially expanded guidance, PATCH for clarifications.
- Compliance MUST be checked at planning and before a feature is declared complete. Deviations MUST
  be recorded in the plan with the simpler alternative that was rejected and why.

**Version**: 1.0.0 | **Ratified**: 2026-12-22 | **Last Amended**: 2026-12-22
