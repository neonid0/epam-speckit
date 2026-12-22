# Quickstart Validation

Commands become available as the matching tasks are completed.

## Prerequisites

- Node.js 22.12 or later
- Current Google Chrome
- For performance checks: the reference laptop (MacBook Pro, M4 Pro, 16-core GPU, 24 GB), on mains
  power, with other heavy applications closed

## Setup

```bash
npm ci
npx playwright install chromium
npm run dev
```

## Automated checks

| Command | Proves |
|---|---|
| `npm run typecheck` | Types are valid |
| `npm test` | SC-002 to SC-005, SC-009 and the reference values in [research.md](./research.md) |
| `npm run test:e2e` | User flows, SC-008, SC-012 and SC-013 |
| `npm run bench` | SC-006, SC-007 and SC-011 in headed Chrome, with a software adapter rejected |

## Manual scenarios

1. **Default run**: Open the page and press Space. Expect stress, rupture, then P, S and surface waves
   reaching the city at 10.0, 17.4 and 18.6 s.
2. **Distance**: Set the city to 120 km and run again. Expect later arrivals and a longer P–S gap.
3. **Merged waves**: Set depth 30 km and distance 10 km. Expect one combined S and surface-wave label.
4. **Time control**: Pause during wave travel, orbit, change view and resume. Expect simulated time to
   continue from the same value.
5. **Station**: After a run, move the station. Expect a new trace without a new run.
6. **Buildings**: Select a 6 m and a 100 m building. Expect periods of about 0.23 s and 2.94 s.
7. **Ray tracing**: Pause at the surface and keep still. Expect the image to settle within 10 s. Move
   the camera and expect an immediate response.
8. **Fallback**: Choose simple lighting. Expect unchanged readings.
9. **Sound**: Unmute and play at 1×. Expect the rumble to change with each marked arrival.
10. **Reduced motion**: Enable it in macOS and reload. Expect no shake or flashing.

## Checks that need people

- SC-001 and SC-010: five non-specialists
- Independent visual critique required by Principle V
