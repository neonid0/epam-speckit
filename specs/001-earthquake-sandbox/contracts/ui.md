# Contract: User Interface

Interface text is Turkish and kept in one file.

## Controls

| Action | Key | Requirement |
|---|---|---|
| Start, pause, resume | Space | FR-011 |
| Restart | R | FR-011 |
| Change speed | 1–4 | FR-012 |
| Switch underground/surface view | V | FR-015 |
| Reset camera | C | FR-014 |
| Mute | M | FR-038 |
| Settings, station, building list, explanations | Tab, arrows, Enter | FR-029 |

Shortcuts are ignored while a text or number field has focus.

## Always visible

- Phase, simulated time and its relation to real time
- Active enlargement factors
- "Educational, not a prediction or safety tool"

## States

| Situation | Behaviour |
|---|---|
| Setting out of range | Field shows the allowed range, start is blocked |
| Setting changed during a run | Notice that it applies to the next run |
| Merged S and surface waves | One combined label that names both |
| Motion too small to see | Notice with the calculated value |
| Ray tracing unavailable | Simple lighting and a notice |
| No WebGPU or WebGL2 | Full-page message with requirements |
| Reduced motion requested | Shake and flashing start off |

## Test hook

Development and test builds expose `window.__sandbox`:

```ts
{
  ready: Promise<void>;
  adapter(): { backend: 'webgpu' | 'webgl2'; software: boolean };
  seek(phase: string, phaseTime: number): void;
  state(): { scenario: object; phase: string; phaseTime: number; arrivals: object };
  metrics(): { frameMs: number[]; gpuMs: number[]; settledMs: number | null };
}
```

It is absent from production builds.
