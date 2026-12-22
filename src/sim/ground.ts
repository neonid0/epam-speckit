export const RECORD_DT = 0.01;
export const G = 9.81;

export type SoilId = 'rock' | 'firm' | 'soft' | 'resonance';

export interface GroundParams {
  pga: number;
  soil: SoilId;
  duration: number;
  seed: number;
  resonancePeriod?: number;
}

export interface GroundMotion {
  dt: number;
  acc: Float64Array;
  disp: Float64Array;
}

export const SOILS: Record<Exclude<SoilId, 'resonance'>, { label: string; frequency: number; damping: number }> = {
  rock: { label: 'Kaya', frequency: 4, damping: 0.6 },
  firm: { label: 'Sert zemin', frequency: 2.5, damping: 0.6 },
  soft: { label: 'Yumuşak zemin', frequency: 0.7, damping: 0.35 },
};

export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LEAD = 2;
const TAIL = 14;

/** Kanai–Tajimi filtered noise with a low-cut (or one sine at the given period), scaled to the requested peak acceleration. */
export function makeGround({ pga, soil, duration, seed, resonancePeriod = 1.5 }: GroundParams): GroundMotion {
  const { frequency, damping } = SOILS[soil === 'resonance' ? 'firm' : soil];
  const n = Math.round((LEAD + duration + TAIL) / RECORD_DT) + 1;
  const rnd = random(seed);
  const waves = soil === 'resonance' ? [{ w: (2 * Math.PI) / resonancePeriod, a: 1, p: 0 }] : Array.from({ length: 260 }, (_, i) => {
    const f = 0.12 * Math.pow(18 / 0.12, (i + rnd()) / 260);
    const r = (f / frequency) ** 2;
    const c = 4 * damping * damping * r;
    const soilGain = (1 + c) / ((1 - r) ** 2 + c);
    const q = (f / 0.25) ** 2;
    const lowCut = (q * q) / ((1 - q) ** 2 + 4 * 0.36 * q);
    return { w: 2 * Math.PI * f, a: Math.sqrt(soilGain * lowCut * f), p: rnd() * 2 * Math.PI };
  });
  const acc = new Float64Array(n);
  const disp = new Float64Array(n);
  const rise = Math.min(4, duration * 0.2);
  const strong = duration * 0.5;
  const w0 = 2 * Math.PI * 0.12;
  let x = 0;
  let v = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i * RECORD_DT - LEAD;
    let env = 0;
    if (t > 0) env = t < rise ? (t / rise) ** 2 : t < strong ? 1 : Math.exp((-3.2 * (t - strong)) / (duration - strong));
    let raw = 0;
    if (env > 1e-4) for (const k of waves) raw += k.a * Math.sin(k.w * t + k.p);
    // The high-pass oscillator's own acceleration is the input, so displacement and acceleration stay consistent.
    const a = raw * env - 2 * 0.7 * w0 * v - w0 * w0 * x;
    acc[i] = a;
    disp[i] = x;
    v += a * RECORD_DT;
    x += v * RECORD_DT;
    peak = Math.max(peak, Math.abs(a));
  }
  const scale = (pga * G) / peak;
  for (let i = 0; i < n; i++) {
    acc[i]! *= scale;
    disp[i]! *= scale;
  }
  return { dt: RECORD_DT, acc, disp };
}
