import { describe, expect, it } from 'vitest';
import { firstMode, simulate, targetPeriod, type SystemId, type SystemParams } from '../../src/sim/building';
import { G, makeGround, type GroundMotion } from '../../src/sim/ground';

const params: SystemParams = { floors: 16, isolationPeriod: 4, friction: 0.05, damperMass: 0.03 };
const quake = (pga: number, soil: 'firm' | 'soft' | 'rock' = 'firm') => makeGround({ pga, soil, duration: 24, seed: 3 });
const ids: SystemId[] = ['conventional', 'reinforced', 'isolated', 'damped'];
const steady = (amp: number, omega: number, seconds: number): GroundMotion => {
  const n = seconds * 100;
  return { dt: 0.01, acc: Float64Array.from({ length: n }, (_, i) => amp * Math.sin(omega * i * 0.01)), disp: new Float64Array(n) };
};

describe('ground motion', () => {
  it('hits the requested peak, repeats for a seed and returns to rest', () => {
    const a = quake(0.4), b = quake(0.4);
    expect(Math.max(...a.acc.map(Math.abs))).toBeCloseTo(0.4 * G, 6);
    expect(a.acc).toEqual(b.acc);
    expect(Math.abs(a.disp.at(-1)!)).toBeLessThan(0.02);
    expect(Math.max(...a.disp.map(Math.abs))).toBeLessThan(0.6);
  });
});

describe('structures', () => {
  it('matches the closed-form first mode of a uniform shear building', () => {
    const n = 10, k = new Float64Array(n).fill(1e8), m = 1e5;
    const exact = 2 * Math.sqrt(1e8 / 1e5) * Math.sin(Math.PI / (2 * (2 * n + 1)));
    expect(firstMode(k, m).omega).toBeCloseTo(exact, 5);
  });

  it('resonates near the textbook amplification at its own period', () => {
    const w = (2 * Math.PI) / targetPeriod('conventional', 16);
    const r = simulate('conventional', params, steady(0.001, w, 60));
    const last = r.disp.slice(-400 * 17).filter((_, i) => i % 17 === 16);
    const top = Math.max(...last.map(Math.abs));
    const single = 0.001 / (2 * 0.05 * w * w);
    expect(top / single).toBeGreaterThan(1.1);
    expect(top / single).toBeLessThan(1.5);
  });

  it('keeps an isolated building stuck below the friction threshold', () => {
    const r = simulate('isolated', params, quake(0.01));
    expect(r.peakSlide).toBeLessThan(0.003);
  });

  it('stays finite and at rest in every system without shaking, and up to 40 floors in the strongest', () => {
    const still: GroundMotion = { dt: 0.01, acc: new Float64Array(200), disp: new Float64Array(200) };
    for (const id of ids) {
      expect(simulate(id, params, still).peakDrift).toBe(0);
      const r = simulate(id, { ...params, floors: 40 }, quake(0.8, 'soft'));
      expect(Number.isFinite(r.peakDrift) && r.peakDrift < 0.12).toBe(true);
    }
  });

  it('collapses the weak frame in extreme shaking, never in mild shaking, and then holds it still', () => {
    expect(ids.map((id) => simulate(id, params, quake(0.2)).collapse)).toEqual([null, null, null, null]);
    const r = simulate('conventional', params, quake(1, 'soft'));
    expect(r.collapse).not.toBeNull();
    const at = (s: number) => r.disp.slice(s * 17, s * 17 + 17);
    expect(at(r.steps - 1)).toEqual(at(r.collapse!.step));
  });

  it('balances base shear against the inertia of all floors', () => {
    const r = simulate('reinforced', params, quake(0.3));
    let worst = 0;
    for (let s = 0; s < r.steps; s++) {
      let inertia = 0;
      for (let i = 1; i <= 16; i++) inertia += r.floorMass * r.acc[s * 17 + i]!;
      worst = Math.max(worst, Math.abs(inertia + r.baseShear[s]!));
    }
    expect(worst / (r.peakShear * r.weight)).toBeLessThan(0.05);
  });

  it('tuned damper cuts resonant sway of an unyielded frame by more than 40 percent', () => {
    const g = makeGround({ pga: 0.006, soil: 'resonance', duration: 40, seed: 1, resonancePeriod: targetPeriod('conventional', 16) });
    const plain = simulate('conventional', params, g), damped = simulate('damped', params, g);
    expect(damped.peakDrift / plain.peakDrift).toBeLessThan(0.6);
  });

  it('isolation and strengthening cut drift, and only isolation avoids the higher floor acceleration', () => {
    const [c, s, i] = ids.map((id) => simulate(id, params, quake(0.4)));
    expect(i!.peakDrift).toBeLessThan(c!.peakDrift);
    expect(s!.peakDrift).toBeLessThan(c!.peakDrift);
    expect(i!.peakAcc).toBeLessThan(s!.peakAcc);
  });
});
