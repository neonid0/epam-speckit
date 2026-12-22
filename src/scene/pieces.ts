import { PLAN, STOREY } from '../sim/building';

/** Breakable pieces per storey: a 4 × 3 grid of floor blocks, then 12 wall panels (4 front, 4 back, 2 per side). */
export const GRID = 12;
export const PIECES = 24;
export const CUT_X = [-3.4, 0, 3.4];
export const CUT_Z = [-2, 2];
const { width: W, depth: D } = PLAN;
const cell = (v: number, cuts: number[]) => cuts.filter((c) => v > c).length;
const X = [-5.2, -1.7, 1.7, 5.2], Z = [-4, 0, 4];

export const blockAt = (x: number, z: number) => cell(z, CUT_Z) * 4 + cell(x, CUT_X);
export function panelAt(x: number, z: number) {
  const front = D / 2 - Math.abs(z), side = W / 2 - Math.abs(x);
  if (side < front && Math.abs(z) < 5.6) return GRID + 8 + (x > 0 ? 2 : 0) + (z > 0 ? 1 : 0);
  return GRID + (z > 0 ? 0 : 4) + cell(x, CUT_X);
}

/** Rest centre and half size of a piece, relative to the bottom of its storey. */
export function pieceBox(p: number) {
  if (p < GRID) return { x: X[p % 4]!, z: Z[p >> 2]!, hx: 1.6, hz: 1.85 };
  if (p < GRID + 8) return { x: X[(p - GRID) % 4]!, z: p < GRID + 4 ? 5.85 : -5.85, hx: 1.6, hz: 0.16 };
  return { x: p < GRID + 10 ? -6.85 : 6.85, z: (p - GRID) % 2 ? 2.85 : -2.85, hx: 0.16, hz: 2.7 };
}

export interface BakeRequest {
  key: number; row: number; x: number; base: number; floors: number; dt: number; steps: number;
  /** Drawn displacement per level at every step, stride floors + 2. */
  shift: Float32Array;
  /** Step at which each wall panel tears off, −1 if it holds; stride 12 per level. */
  torn: Int32Array;
  collapse: { step: number; storey: number; direction: 1 | -1 } | null;
}
export interface Hit { t: number; x: number; y: number; z: number; size: number; water: boolean }
export interface Bake {
  key: number; row: number; first: number; frames: number; levels: number;
  /** Step of release per piece, −1 for never; stride PIECES. */
  released: Int32Array;
  /** Position and quaternion per piece and frame, building-local; frames start at step `first`. */
  poses: Float32Array;
  hits: Hit[];
}
export const FRAME_STEPS = 3;
export const H = STOREY;
