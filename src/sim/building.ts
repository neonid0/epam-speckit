import { G, type GroundMotion } from './ground';

export type SystemId = 'conventional' | 'reinforced' | 'isolated' | 'damped';

export interface SystemParams {
  floors: number;
  isolationPeriod: number;
  friction: number;
  damperMass: number;
}

export interface Response {
  id: SystemId;
  floors: number;
  steps: number;
  dt: number;
  period: number;
  weight: number;
  floorMass: number;
  /** Displacement relative to the ground; stride floors + 1, level 0 is the base slab. */
  disp: Float32Array;
  /** Absolute acceleration, same layout. */
  acc: Float32Array;
  /** Storey shear divided by storey yield strength; stride floors. */
  demand: Float32Array;
  baseShear: Float32Array;
  damper: Float32Array;
  drift: Float32Array;
  peakDrift: number;
  peakAcc: number;
  peakShear: number;
  peakSlide: number;
  peakStroke: number;
  residualDrift: number;
  /** First storey to lose its load-bearing capacity; the building is held still from that step on. */
  collapse: { step: number; storey: number; direction: 1 | -1 } | null;
}

export const STOREY = 3.1;
export const PLAN = { width: 14, depth: 12 };
const FLOOR_MASS = PLAN.width * PLAN.depth * 1000;
const SUBSTEPS = 16;
const ZETA = 0.05;
const HARDENING = 0.05;
const COLLAPSE_DRIFT = 0.08;
const RESIDUAL_STRENGTH = 0.1;
/** Drift where strength starts to fall, and where only the residual is left: brittle old frame, ductile walls. */
const SOFTENING = { frame: [0.015, 0.05], wall: [0.02, 0.07] } as const;

/** Interstorey drift limits for immediate occupancy, life safety and collapse prevention (FEMA 356, table C1-3). */
export const LIMITS = { frame: [0.01, 0.02, 0.04], wall: [0.005, 0.01, 0.02] } as const;

export const limitsFor = (id: SystemId) => (id === 'reinforced' ? LIMITS.wall : LIMITS.frame);

export function targetPeriod(id: SystemId, floors: number) {
  const h = floors * STOREY;
  return id === 'reinforced' ? 0.0488 * h ** 0.75 : 0.0466 * h ** 0.9;
}

export function firstMode(k: Float64Array, m: number) {
  const n = k.length;
  let u = Float64Array.from(k, (_, i) => (i + 1) / n);
  let w2 = 0;
  for (let it = 0; it < 60; it++) {
    const next = new Float64Array(n);
    let shear = 0;
    const story = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      shear += m * u[i]!;
      story[i] = shear / k[i]!;
    }
    let x = 0;
    for (let i = 0; i < n; i++) next[i] = x += story[i]!;
    const top = next[n - 1]!;
    w2 = u[n - 1]! / top;
    u = next.map((v) => v / top);
  }
  return { omega: Math.sqrt(w2), shape: u };
}

function structure(id: SystemId, floors: number) {
  const m = id === 'reinforced' ? FLOOR_MASS * 1.08 : FLOOR_MASS;
  const k = new Float64Array(floors);
  const fy = new Float64Array(floors);
  const cs = id === 'reinforced' ? 0.28 : 0.1;
  const weight = floors * m * G;
  let above = 0;
  const sum = (floors * (floors + 1)) / 2;
  for (let i = floors - 1; i >= 0; i--) {
    above += (i + 1) / sum;
    k[i] = 0.35 + 0.65 * above;
    fy[i] = cs * weight * (0.12 + 0.88 * above);
  }
  const target = (2 * Math.PI) / targetPeriod(id, floors);
  const factor = (target / firstMode(k, m).omega) ** 2;
  for (let i = 0; i < floors; i++) k[i]! *= factor;
  return { m, k, fy, omega: target, shape: firstMode(k, m).shape, weight };
}

export function simulate(id: SystemId, p: SystemParams, ground: GroundMotion): Response {
  const n = p.floors;
  const { m, k, fy, omega, shape, weight } = structure(id, n);
  const isolated = id === 'isolated';
  const damped = id === 'damped';
  const steps = ground.acc.length;
  const h = ground.dt / SUBSTEPS;

  const w2 = omega * 4;
  const alphaM = (2 * ZETA * omega * w2) / (omega + w2);
  const betaK = (2 * ZETA) / (omega + w2);

  const modal = shape.reduce((s, v) => s + m * v * v, 0);
  const md = damped ? p.damperMass * modal : 0;
  const mu = p.damperMass;
  const wd = omega / (1 + mu);
  const kd = md * wd * wd;
  const cd = 2 * Math.sqrt((3 * mu) / (8 * (1 + mu))) * md * wd;

  const total = (n + 1) * m * G;
  const kr = total / G * ((2 * Math.PI) / p.isolationPeriod) ** 2;
  const slip = p.friction * total;
  const ks = slip / 0.002;

  const u = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  const a = new Float64Array(n + 1);
  const f = new Float64Array(n + 2);
  const z = new Float64Array(n);
  const material = new Float64Array(n);
  const strength = new Float64Array(n).fill(1);
  const [soft, spent] = SOFTENING[id === 'reinforced' ? 'wall' : 'frame'];
  let zb = 0, ud = 0, vd = 0;

  const r: Response = {
    id, floors: n, steps, dt: ground.dt, weight, floorMass: m,
    period: isolated ? p.isolationPeriod : (2 * Math.PI) / omega,
    disp: new Float32Array(steps * (n + 1)), acc: new Float32Array(steps * (n + 1)),
    demand: new Float32Array(steps * n), drift: new Float32Array(steps * n),
    baseShear: new Float32Array(steps), damper: new Float32Array(steps),
    peakDrift: 0, peakAcc: 0, peakShear: 0, peakSlide: 0, peakStroke: 0, residualDrift: 0, collapse: null,
  };

  for (let s = 0; s < steps; s++) {
    const g0 = ground.acc[s]!;
    const g1 = ground.acc[Math.min(s + 1, steps - 1)]!;
    let base = 0;
    for (let j = 0; j < SUBSTEPS && !r.collapse; j++) {
      const ag = g0 + ((g1 - g0) * j) / SUBSTEPS;
      for (let i = 0; i < n; i++) {
        const d = u[i + 1]! - u[i]!;
        const rate = v[i + 1]! - v[i]!;
        const drift = Math.abs(d) / STOREY;
        if (drift > soft) strength[i] = Math.min(strength[i]!, Math.max(RESIDUAL_STRENGTH, 1 - (drift - soft) / (spent - soft)));
        if (drift > COLLAPSE_DRIFT) r.collapse ??= { step: s, storey: i, direction: d > 0 ? 1 : -1 };
        const dy = (strength[i]! * fy[i]!) / k[i]!;
        z[i] = Math.max(-dy, Math.min(dy, z[i]! + rate * h));
        material[i] = k[i]! * (HARDENING * strength[i]! * d + (1 - HARDENING) * z[i]! + betaK * rate);
        f[i + 1] = material[i]! - ((n - i) * m * G * d) / STOREY;
      }
      const fd = damped ? kd * (ud - u[n]!) + cd * (vd - v[n]!) : 0;
      let drag = 0;
      for (let i = 1; i <= n; i++) {
        const rel = alphaM * m * (v[i]! - v[0]!);
        drag += rel;
        a[i] = -ag + ((i < n ? f[i + 1]! : fd) - f[i]! - rel) / m;
      }
      if (isolated) {
        zb = Math.max(-0.002, Math.min(0.002, zb + v[0]! * h));
        base = kr * u[0]! + ks * zb;
        a[0] = -ag + (f[1]! + drag - base) / m;
        v[0]! += a[0]! * h;
        u[0]! += v[0]! * h;
      } else base = f[1]! + drag;
      if (damped) {
        vd += (-ag - fd / md) * h;
        ud += vd * h;
      }
      for (let i = 1; i <= n; i++) {
        v[i]! += a[i]! * h;
        u[i]! += v[i]! * h;
      }
    }
    if (r.collapse) { a.fill(-g1); f.fill(0); material.fill(0); base = 0; }
    const at = s * (n + 1);
    for (let i = 0; i <= n; i++) {
      const abs = i === 0 && !isolated ? g1 : a[i]! + g1;
      r.disp[at + i] = u[i]!;
      r.acc[at + i] = abs;
      if (i > 0) r.peakAcc = Math.max(r.peakAcc, Math.abs(abs));
    }
    for (let i = 0; i < n; i++) {
      const drift = (u[i + 1]! - u[i]!) / STOREY;
      r.drift[s * n + i] = drift;
      r.demand[s * n + i] = material[i]! / fy[i]!;
      r.peakDrift = Math.max(r.peakDrift, Math.abs(drift));
      if (s === steps - 1) r.residualDrift = Math.max(r.residualDrift, Math.abs(drift));
    }
    r.baseShear[s] = base;
    r.damper[s] = damped ? ud - u[n]! : 0;
    r.peakShear = Math.max(r.peakShear, Math.abs(base) / weight);
    r.peakSlide = Math.max(r.peakSlide, Math.abs(u[0]!));
    r.peakStroke = Math.max(r.peakStroke, Math.abs(r.damper[s]!));
  }
  return r;
}
