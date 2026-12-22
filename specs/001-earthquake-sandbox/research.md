# Research: Interactive Earthquake Sandbox

**Date**: 2026-12-22

Values marked ✔ were recomputed for this project before any implementation, and the ground-motion
coefficients were compared with the OpenQuake table. Other items rest on the linked source.

## 1. Rendering stack

- **Decision**: Three.js 0.188.0 `WebGPURenderer`, `three-mesh-bvh` 0.10.1, `three-gpu-pathtracer`
  0.0.31. Pin exact versions.
- **Rationale**: The published packages contain WebGPU BVH traversal (`three-mesh-bvh/webgpu`) and a
  progressive WebGPU path tracer (`three-gpu-pathtracer/webgpu`). `WebGPURenderer` also has a WebGL2
  backend for the fallback.
- **Risk**: The path tracer's README calls its WebGPU version unstable and advises locking the BVH
  version.
- **Alternatives**: `@pmndrs/bvh` and MuTracer, kept as spike fallbacks. Writing our own path tracer is
  rejected as unnecessary.

## 2. Ray tracing during playback

- **Fact**: Browsers do not expose hardware ray tracing through WebGPU. The
  [proposal](https://github.com/gpuweb/gpuweb/issues/11055) is still open, so traversal runs in compute
  shaders.
- **Decision**: Rasterize the scene at full resolution. Trace sun-shadow, reflection and one-bounce
  indirect rays at half resolution against a two-level BVH, then denoise and composite. Draw
  translucent wave shells afterwards, outside the traced scene.
- **Key technique**: A building's first-mode shape is taken as linear with height, which is exactly a
  shear matrix. Swaying needs only per-object transforms, so no building BVH is rebuilt.
- **Constraint**: The path tracer ignores vertex-shader displacement. Traced geometry must move through
  transforms or CPU-written vertices.
- **Alternatives**: Screen-space effects (SSGI, SSR) miss anything off screen and are not ray tracing.
  They are step-down options. Rebuilding one merged BVH per frame is rejected for its cost.

## 3. Ray tracing while paused

- **Decision**: `WebGPUPathTracer` with frozen transforms. The raster image stays visible until samples
  replace it. Start at 3 bounces.
- **Decision**: No learned denoiser at first, because it adds a dependency and a weights download. Add
  it only if the spike misses the 10 s target.

## 4. Performance spike (first task, go/no-go)

Scene: 200 swaying buildings, terrain, crust block, reflective windows and three wave shells at
1920×1080 on the reference laptop. Test static, street-level and orbiting cameras, 60 s each.

| Gate | Pass |
|---|---|
| Playback frame rate | Average ≥ 60 fps, no frame longer than 33.3 ms |
| GPU time | ≤ 14 ms average, of which tracing and denoising ≤ 6 ms |
| Scene update on CPU | ≤ 1 ms average |
| Pause to settled image | ≤ 10 s, including preparation |
| Correctness | Traced shadows follow sheared buildings, with no visible detachment |

**Step-down order for playback**: fewer secondary rays → reflections on glass only → screen-space
indirect light → traced sun shadows only. **For the paused image**: fewer bounces → learned denoiser →
lower internal resolution.

**No-go**: If traced sun shadows alone miss the frame budget, FR-031 cannot be met as written. Work
stops and the owner decides whether to change the requirement.

## 5. Wave speeds and arrivals

- **Decision**: Uniform Poisson solid with VS = 3.5 km/s, VP = √3·VS = 6.0622 km/s and Rayleigh speed
  VR = 0.919402·VS = 3.2179 km/s ✔. Speeds lie within
  [USGS typical ranges](https://earthquake.usgs.gov/education/shakingsimulations/classroom.php).
- With epicentral distance D, depth h and R = √(D² + h²): tP = R/VP, tS = R/VS,
  tR = max(tS, D/VR).
- **Reason for the maximum**: D/VR alone would let surface waves arrive before P waves close to a deep
  source. Surface waves separate from S only when D > 2.338·h ✔.
- The drawn surface-wave radius is min(VR·t, √(VS²t² − h²)), so the picture and the seismograph agree.
- **Classification**: P and S calculated, surface wave approximated.

## 6. Fault size and slip

- **Decision**: [Wells and Coppersmith (1994)](https://www.ce.memphis.edu/7137/PDFs/attenuations/wells_coppersmith_1994.pdf)
  strike-slip: length = 10^(−2.57 + 0.62M) km, width = 10^(−0.76 + 0.27M) km.
- Moment M0 = 10^(1.5M + 9.1) N·m ([USGS](https://www.usgs.gov/programs/earthquake-hazards/magnitude-types)).
  Mean slip = M0/(μ·length·width), with μ = 34.3 GPa.
- The relations start at M 4.8, so smaller events are labelled as extrapolated. A rupture that would
  extend above the surface is shifted down.
- The fault strikes perpendicular to the line towards the city, so even a 120 km rupture does not run
  through the city.

## 7. Ground-motion strength

- **Decision**: Akkar, Sandıkkaya and Bommer (2014), hypocentral-distance version, median, rock site
  (VS30 = 750 m/s), strike-slip. Coefficients checked against
  [OpenQuake](https://github.com/gem/oq-engine/blob/master/openquake/hazardlib/gsim/akkar_2014.py) ✔.
  No OpenQuake code is copied.
- ln Y = a1 + F + a3(8.5 − M)² + [a4 + 0.2529(M − 6.75)]·ln√(D² + h² + 7.5²), where F is
  0.0029(M − 6.75) up to M 6.75 and −0.5096(M − 6.75) above it.

| Output | a1 | a3 | a4 | Unit |
|---|---:|---:|---:|---|
| PGA | 3.26685 | −0.04846 | −1.47905 | g |
| PGV | 6.72743 | −0.11474 | −1.17694 | cm/s |

- **Why this model**: It is published for M 4–8, depth up to 30 km and distance up to 200 km, and was
  developed for Europe and the Middle East. The farthest station is therefore limited to R ≤ 200 km.
- **Limits to disclose**: Possible overprediction near M 4, and few large deep events in its data.

Reference values, fixed before implementation ✔:

| M, D, h | PGA (g) | PGV (cm/s) |
|---|---:|---:|
| 4, 10, 5 | 0.034181 | 0.623632 |
| 6, 40, 10 | 0.037943 | 2.467445 |
| 6.75, 10, 30 | 0.131272 | 9.765229 |
| 7.5, 150, 30 | 0.025959 | 3.536436 |
| 7.5, 10, 5 | 0.596840 | 39.003897 |

## 8. Ground-motion record

- **Decision**: Sum P, S and surface-wave packets, each an oscillation under a
  [Saragoni–Hart envelope](https://www.daveboore.com/pubs_online/boore_stochastic_method_pageoph.pdf)
  (ε = 0.2, η = 0.05), sampled every 0.01 s. Envelope length is 2(1/fc + 0.05R), with Brune corner
  frequency fc for a 15 MPa stress drop.
- Frequencies: S = max(1 Hz, fc), P = 2 × S, surface = min(0.5 Hz, fc). P weight is 0.5.
- Surface-wave weight is exp(−0.3933·2π·f·h/VR), so it falls with depth as FR-009 requires.
- S motion is split equally between the two horizontal directions. All components are then scaled
  together so that the geometric mean of the horizontal peaks equals the PGA from section 7.
- **Rejected variant**: S motion in one direction only. At the epicentre one horizontal component
  nearly vanishes, and scaling inflated the other to 341 times the target. With the equal split, each
  component stays between 0.68 and 1.46 times the target over the tested grid ✔.
- Each packet is baseline-corrected so that integrated ground displacement does not drift.
- **Classification**: Peak strength calculated, waveform illustrative. PGV from section 7 is a separate
  reference and is not matched by the record.

## 9. Building response

- **Decision**: Period T = 0.0466·H^0.9 s (ASCE 7-22 concrete moment frame, H in metres), 5% damping,
  linear oscillator, solved with the exact update for piecewise-linear input
  ([Nigam and Jennings](https://authors.library.caltech.edu/records/4v0yw-dax32)).
- Roof displacement = 3N/(2N + 1) × oscillator displacement for N equal storeys and a linear mode
  shape.
- Reference values ✔ for T = 1 s after 1 s: undamped ramp of 1 m/s³ gives u = −0.0253302959 m. Damped
  constant 1 m/s² gives u = −0.0068368300 m.
- SC-004's independent reference is a separate fine-step numerical integration in the test code.
- **Classification**: Response calculated, period approximated.

## 10. Aftershocks

- **Decision**: [Reasenberg–Jones](https://earthquake.usgs.gov/data/oaf/background.php) rates with
  generic California values a = −1.67, b = 0.91, p = 1.08, c = 0.05 days, over 0.01–30 days, for events
  down to three magnitudes below the main one. This gives 70.43 expected events ✔.
- Count, times, magnitudes and positions come from a seeded generator. Magnitudes are capped at the
  mainshock magnitude. Positions around the fault are illustrative.
- Reference: M 6.5, threshold 5.5, starting at 0.01 days for 7 days gives a probability of 0.57799 ✔.
- **Limit to disclose**: Parameters were derived from mainshocks of M 5 and above.

## 11. Scale

- **Decision**: One scene unit is 1 km. City, building movement, ground ripples and fault slip are
  enlarged, each by a displayed factor. Without this, a 50 m building is invisible beside a 150 km
  crust section.

## 12. Sound

- **Decision**: Web Audio synthesis with no audio files. Seeded noise is filtered and its level is set
  each frame from the station record at the current simulated time. Pause, speed and replay therefore
  need no separate audio timeline.
- **Alternative**: Playing the record sped up. Rejected because its timing would no longer match the
  seismograph.

## 13. Application and testing

- **Decision**: TypeScript 7.1.2, Vite 8.4.5, Vitest 5.1.2, Playwright 1.66.1, plain DOM for controls
  and Canvas 2D for the seismograph. A UI framework is not justified for one screen.
- Simulation tests run in Node. Performance tests use headed Chrome on the reference laptop, because
  headless runs may use software rendering. Tests must reject a software adapter.
- GPU time is measured with Three.js `GPUTimer`, and frame time with `requestAnimationFrame`.
