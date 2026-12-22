import RAPIER from '@dimforge/rapier3d-compat';
import { random } from '../sim/ground';
import { FRAME_STEPS, GRID, H, PIECES, pieceBox, type Bake, type BakeRequest, type Hit } from './pieces';

const G = 9.81;
const WATER = -2.7, QUAY = 17, FAR = 64;
const FALLING = (0x0001 << 16) | 0x0003, FIXED = (0x0002 << 16) | 0x0001;
type V = [number, number, number];
type Q = [number, number, number, number];

const axisQuat = (a: V, t: number): Q => { const s = Math.sin(t / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function rotate(v: V, q: Q): V {
  const u: V = [q[0], q[1], q[2]], t = cross(u, v).map((c) => c * 2) as V, w = cross(u, t);
  return [v[0] + q[3] * t[0] + w[0], v[1] + q[3] * t[1] + w[1], v[2] + q[3] * t[2] + w[2]];
}

function bake(r: BakeRequest): { bake: Bake; buffers: ArrayBuffer[] } {
  const { floors, collapse, base } = r, levels = floors + 1, count = levels * PIECES, rnd = random(100 + r.row);
  const released = new Int32Array(count).fill(-1);
  let first = r.steps;
  for (let l = 0; l < floors; l++) for (let p = GRID; p < PIECES; p++) {
    const s = r.torn[l * 12 + p - GRID]!;
    if (s >= 0 && (!collapse || s < collapse.step)) { released[l * PIECES + p] = s; first = Math.min(first, s); }
  }
  if (collapse) first = Math.min(first, collapse.step);
  if (first >= r.steps - FRAME_STEPS) return { bake: { key: r.key, row: r.row, first: r.steps, frames: 0, levels, released: released.fill(-1), poses: new Float32Array(0), hits: [] }, buffers: [] };

  const world = new RAPIER.World({ x: 0, y: -G, z: 0 });
  world.timestep = 1 / 60;
  const solid = (x: number, y: number, z: number, hx: number, hy: number, hz: number) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x - r.x, y - base, z).setCollisionGroups(FIXED).setFriction(0.9));
  solid(0, -10, -241.5, 500, 10, 258.5);
  solid(0, -15.5, 40, 500, 10, 60);
  solid(0, -10, FAR + 200, 500, 10, 200);
  solid(0, 7, -33, 500, 7, 11);
  solid(0, 8, FAR + 20.5, 500, 8, 5.5);
  for (let i = 0; i < 4; i++) if (i !== r.row) solid((i - 1.5) * 26, 20, 0, 7, 20, 6);
  if (!collapse) solid(r.x, floors * H / 2 + base, 0, 6.6, floors * H / 2, 5.55);

  const shift = (s: number, l: number) => r.shift[Math.min(r.steps - 1, s) * (floors + 2) + l]!;
  const rest = (l: number, p: number): V => { const b = pieceBox(p); return [b.x, l * H + (l === floors ? 0.7 : H / 2), b.z]; };
  const seat = (s: number, l: number, p: number): V => { const c = rest(l, p); c[0] += l === floors ? shift(s, l) : (shift(s, l) + shift(s, l + 1)) / 2; return c; };

  const bodies: (RAPIER.RigidBody | null)[] = Array.from({ length: count }, () => null);
  const spawn = (i: number, at: V, q: Q, v: V, w: V) => {
    const l = Math.floor(i / PIECES), p = i % PIECES, b = pieceBox(p);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...at).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] })
      .setLinvel(...v).setAngvel({ x: w[0], y: w[1], z: w[2] }).setLinearDamping(0.04).setAngularDamping(0.35));
    const add = (hx: number, hy: number, hz: number, y: number) => world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, 0).setDensity(1.2).setFriction(0.85).setRestitution(0.04).setCollisionGroups(FALLING), body);
    if (p < GRID) { add(b.hx * 0.97, 0.24, b.hz * 0.97, l === floors ? -0.45 : H / 2 - 0.25); if (l < floors) add(0.3, 1.1, 0.3, -0.15); }
    else add(b.hx * 0.97, l === floors ? 0.3 : 1.45, b.hz * 0.97, 0);
    bodies[i] = body;
    return body;
  };

  const tilt: V = collapse ? (() => { const x = collapse.direction * 0.34, z = 0.94; return [z, 0, -x]; })() : [1, 0, 0];
  const lean: V = [-tilt[2], 0, tilt[0]];
  const f = collapse?.storey ?? 0, blockHeight = Math.max(H, (floors - f) * H);
  const pivot: V = [lean[0] * 5 + (collapse ? shift(collapse.step, f) : 0), f * H, lean[2] * 5];
  let theta = 0, omega = 0.09, sink = 0, fall = 0, whole = collapse !== null;
  const blockPose = (i: number): { at: V; q: Q; v: V; w: V } => {
    const c = seat(collapse!.step, Math.floor(i / PIECES), i % PIECES), q = axisQuat(tilt, theta);
    const arm = rotate([c[0] - pivot[0], c[1] - pivot[1], c[2] - pivot[2]], q), w = tilt.map((a) => a * omega) as V, v = cross(w, arm);
    return { at: [pivot[0] + arm[0], pivot[1] + arm[1] - sink, pivot[2] + arm[2]], q, v: [v[0], v[1] - fall, v[2]], w };
  };

  const steps = r.steps - first, frames = Math.ceil(steps / FRAME_STEPS) + 1;
  const poses = new Float32Array(frames * count * 7), hits: Hit[] = [];
  const grounded = new Uint8Array(count), last = new Float32Array(count);
  const free = (i: number, s: number, jitter: number) => {
    if (bodies[i]) return;
    const { at, q, v, w } = blockPose(i);
    released[i] = Math.min(released[i]! < 0 ? s : released[i]!, s);
    spawn(i, at, q, [v[0] + (rnd() - 0.5) * jitter, v[1], v[2] + (rnd() - 0.5) * jitter], [w[0] + (rnd() - 0.5) * jitter * 0.3, w[1] + (rnd() - 0.5) * jitter * 0.3, w[2] + (rnd() - 0.5) * jitter * 0.3]);
  };

  let clock = 0;
  for (let n = 0; n < frames; n++) {
    const s = first + n * FRAME_STEPS, until = (n * FRAME_STEPS) / 100;
    for (let l = 0; l < floors; l++) for (let p = GRID; p < PIECES; p++) {
      const i = l * PIECES + p;
      if (released[i]! < 0 || released[i]! > s || bodies[i] || (collapse && s >= collapse.step)) continue;
      const b = pieceBox(p), out: V = p < GRID + 4 ? [0, 0, 1] : p < GRID + 8 ? [0, 0, -1] : [Math.sign(b.x), 0, 0], push = 0.9 + rnd() * 1.4;
      const drift = ((shift(s, l) - shift(Math.max(0, s - 3), l)) / 0.03) * 0.5, at = seat(released[i]!, l, p);
      const spin = cross([0, 1, 0], out).map((a) => a * (0.25 + rnd() * 0.9)) as V;
      spawn(i, [at[0] + out[0] * 0.3, at[1], at[2] + out[2] * 0.3], [0, 0, 0, 1], [out[0] * push + drift, 0, out[2] * push], spin);
    }
    while (clock < until - 1e-6) {
      const dt = world.timestep;
      if (whole && collapse && first / 100 + clock >= collapse.step / 100 - 1e-6) {
        const age = first / 100 + clock - collapse.step / 100;
        omega += ((1.5 * G) / blockHeight) * Math.sin(theta + 0.07) * dt * 1.15;
        theta += omega * dt;
        fall = sink < 2.2 * H ? fall + G * 0.45 * dt : fall * 0.9;
        sink += fall * dt;
        const now = first + Math.round(clock * 100);
        for (let l = f - 1; l >= 0; l--) if (age > 0.3 + (f - 1 - l) * 0.16) for (let p = 0; p < PIECES; p++) {
          const i = l * PIECES + p;
          if (!bodies[i]) { released[i] = released[i]! < 0 ? now : released[i]!; spawn(i, seat(collapse.step, l, p), [0, 0, 0, 1], [(rnd() - 0.5) * 2, -1, (rnd() - 0.5) * 2], [0, 0, 0]); }
        }
        for (let l = f; l < Math.min(floors, f + Math.ceil(sink / H + 0.02)); l++) for (let p = 0; p < PIECES; p++) free(l * PIECES + p, now, 1.6);
        if (theta > 0.62 || age > 7 || (blockHeight < 5 * H && sink > H)) {
          whole = false;
          for (let i = f * PIECES; i < count; i++) free(i, now, 0.5);
        }
      }
      world.step();
      clock += dt;
    }
    for (let i = 0; i < count; i++) {
      const o = (n * count + i) * 7, b = bodies[i];
      if (b) {
        const t = b.translation(), q = b.rotation();
        poses.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w], o);
        const vy = b.linvel().y, y = t.y + base, z = t.z, river = z > QUAY && z < FAR;
        if (!(grounded[i]! & 1) && river && y < WATER + 0.6) { grounded[i]! |= 3; hits.push({ t: s, x: t.x + r.x, y: WATER, z, size: Math.min(1.5, Math.abs(vy) / 12), water: true }); }
        else if (!(grounded[i]! & 1) && last[i]! < -3 && vy - last[i]! > 2.5) { grounded[i]! |= 1; hits.push({ t: s, x: t.x + r.x, y: Math.max(0.2, y - 1), z, size: Math.min(1.5, -last[i]! / 12), water: false }); }
        last[i] = vy;
      } else if (whole && collapse && s >= collapse.step && Math.floor(i / PIECES) >= f) {
        const { at, q } = blockPose(i);
        poses.set([...at, ...q], o);
        if (released[i]! < 0) released[i] = collapse.step;
      } else poses[o + 6] = 1;
    }
  }
  if (collapse) for (let i = f * PIECES; i < count; i++) if (released[i]! > collapse.step) released[i] = collapse.step;
  world.free();
  return { bake: { key: r.key, row: r.row, first, frames, levels, released, poses, hits }, buffers: [poses.buffer, released.buffer] };
}

const ready = RAPIER.init();
self.onmessage = async (e: MessageEvent<BakeRequest>) => {
  await ready;
  const { bake: b, buffers } = bake(e.data);
  (self as unknown as Worker).postMessage(b, buffers);
};
