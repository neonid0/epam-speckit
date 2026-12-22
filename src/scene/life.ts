import * as THREE from 'three/webgpu';
import {
  Fn, cameraPosition, float, mix, mx_noise_float, normalize, positionWorld, pow, reflector, sin, vec2, vec3,
} from 'three/tsl';
import { random } from '../sim/ground';
import { FAR_QUAY, QUAY, WATER_Y, bikeGeometry } from './city';
import { Geo, type Surface } from './geo';
import { state } from './materials';
import { LAYER } from './textures';

export function createRiver(scene: THREE.Scene, sun: THREE.Vector3) {
  const mirror = reflector({ resolutionScale: 0.5, generateMipmaps: false, bounces: false });
  mirror.target.rotateX(-Math.PI / 2);
  mirror.target.position.set(0, WATER_Y, 0);
  scene.add(mirror.target);
  const t = state.time, p = positionWorld.xz;
  const wave = Fn(([q]: [never]) => {
    const v = q as unknown as ReturnType<typeof vec2>;
    const broad = mx_noise_float(vec3(v.x.mul(0.16).sub(t.mul(0.22)), v.y.mul(0.34), t.mul(0.12))).mul(0.6);
    const mid = mx_noise_float(vec3(v.x.mul(0.7).sub(t.mul(0.5)), v.y.mul(1.3), t.mul(0.35))).mul(0.24);
    const fine = mx_noise_float(vec3(v.x.mul(2.6).sub(t.mul(0.9)), v.y.mul(4.1), t.mul(0.8))).mul(0.07);
    const quake = sin(v.y.mul(2.4).add(t.mul(11))).add(sin(v.x.mul(1.9).sub(t.mul(9)))).mul(0.16).mul(state.shake);
    return broad.add(mid).add(fine).add(quake);
  });
  const h = wave(p as never) as unknown as ReturnType<typeof float>, d = 0.12;
  const hx = wave(p.add(vec2(d, 0)) as never) as unknown as typeof h, hz = wave(p.add(vec2(0, d)) as never) as unknown as typeof h;
  const view = cameraPosition.sub(positionWorld), distance = view.length(), v = normalize(view);
  const calm = float(1).div(distance.mul(0.012).add(1));
  const slope = vec2(h.sub(hx), h.sub(hz)).div(d).mul(0.13).mul(calm);
  const n = normalize(vec3(slope.x, 1, slope.y));
  mirror.uvNode = mirror.uvNode!.add(slope.mul(vec2(0.35, 0.55)).mul(float(14).div(distance.add(10)).add(0.12)) as never) as never;
  const fresnel = float(0.03).add(float(0.97).mul(pow(float(1).sub(n.dot(v).max(0)), 5))).clamp(0, 1);
  const deep = mix(vec3(0.018, 0.05, 0.045), vec3(0.05, 0.1, 0.08), h.mul(0.6).add(0.45).clamp(0, 1));
  const half = normalize(v.add(vec3(sun)));
  const glint = pow(n.dot(half).max(0), 420).mul(9);
  const material = new THREE.MeshBasicNodeMaterial();
  material.colorNode = mix(deep, mirror.rgb, fresnel.mul(0.92).add(0.06)).add(vec3(1, 0.82, 0.6).mul(glint)) as never;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, FAR_QUAY - QUAY).rotateX(-Math.PI / 2), material);
  water.position.set(0, WATER_Y, (QUAY + FAR_QUAY) / 2);
  scene.add(water);
}

function gullParts() {
  const white: Surface = { color: 0xf4f4f1, rough: 0.8 }, grey: Surface = { color: 0x9aa3aa, rough: 0.8 }, tip: Surface = { color: 0x22252a, rough: 0.8 };
  const body = new Geo();
  body.add(new THREE.SphereGeometry(0.13, 12, 9).scale(2.1, 0.95, 0.95), white).ball(0.29, 0.02, 0, 0.085, white, 1, 10);
  body.add(new THREE.ConeGeometry(0.026, 0.13, 6).rotateZ(-Math.PI / 2).translate(0.41, 0.04, 0), { color: 0xe8a62c });
  for (const z of [-0.06, 0.06]) body.ball(0.33, 0.09, z, 0.012, tip, 1, 5);
  body.quad([-0.22, 0.02, 0.05], [-0.22, 0.02, -0.05], [-0.47, 0.02, -0.11], [-0.47, 0.02, 0.11], white).quad([-0.47, 0.018, 0.11], [-0.47, 0.018, -0.11], [-0.22, 0.018, -0.05], [-0.22, 0.018, 0.05], white);
  const inner = new Geo(), outer = new Geo();
  const both = (g: Geo, a: number[], b: number[], c: number[], d: number[], s: Surface) => g.quad(a, b, c, d, s).quad(d.map((v, i) => (i === 1 ? v - 0.004 : v)), c.map((v, i) => (i === 1 ? v - 0.004 : v)), b.map((v, i) => (i === 1 ? v - 0.004 : v)), a.map((v, i) => (i === 1 ? v - 0.004 : v)), white);
  both(inner, [-0.13, 0, 0], [0.13, 0, 0], [0.17, 0, -0.34], [-0.08, 0, -0.34], grey);
  both(outer, [-0.08, 0, 0], [0.17, 0, 0], [0.02, 0, -0.33], [-0.07, 0, -0.33], grey);
  both(outer, [-0.07, 0, -0.33], [0.02, 0, -0.33], [-0.16, 0, -0.5], [-0.17, 0, -0.5], tip);
  return [body, inner, outer].map((g) => g.build());
}

const TRS = (x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, m: THREE.Matrix4, e = new THREE.Euler(), q = new THREE.Quaternion()) =>
  m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));

function hull(g: Geo, length: number, width: number, height: number, s: Surface) {
  const n = 14, half = (t: number) => (width / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 3.2)), 0.7);
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, xa = (a - 0.5) * length, xb = (b - 0.5) * length, ya = height * (1 + 0.35 * (a * 2 - 1) ** 4), yb = height * (1 + 0.35 * (b * 2 - 1) ** 4);
    g.quad([xa, -0.5, half(a) * 0.75], [xb, -0.5, half(b) * 0.75], [xb, yb, half(b)], [xa, ya, half(a)], s);
    g.quad([xb, -0.5, -half(b) * 0.75], [xa, -0.5, -half(a) * 0.75], [xa, ya, -half(a)], [xb, yb, -half(b)], s);
    g.quad([xa, ya - 0.12, half(a)], [xb, yb - 0.12, half(b)], [xb, yb - 0.12, -half(b)], [xa, ya - 0.12, -half(a)], { color: 0xa9804f, layer: LAYER.wood });
  }
}

function tourBoat() {
  const g = new Geo(), white: Surface = { color: 0xf0ede4, rough: 0.35 }, glass: Surface = { color: 0x31454e, rough: 0.06, metal: 0.6 };
  hull(g, 20, 4.4, 1.0, { color: 0x1f3f5a, rough: 0.35 });
  g.box(-0.8, 0.9, 0, 14, 0.5, 3.5, white).box(-0.8, 1.4, 0, 13.6, 1.1, 3.3, glass).box(-0.8, 2.5, 0, 14.2, 0.14, 3.7, white);
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) g.box(-7.6 + i * 1.7, 1.4, k * 1.66, 0.1, 1.1, 0.06, white);
  g.bar([-9.2, 1, 0], [-9.6, 3, 0], 0.03, white).box(-9.9, 2.4, 0, 0.8, 0.5, 0.02, { color: 0xc23a30 });
  return g.build();
}

function houseBoat(c: number) {
  const g = new Geo();
  hull(g, 15, 3.9, 0.9, { color: 0x2c2f33, rough: 0.6 });
  g.box(-0.5, 0.75, 0, 9.5, 1.65, 2.9, { color: c, layer: LAYER.wood }).box(-0.5, 2.4, 0, 9.9, 0.12, 3.2, { color: 0xe9e2d2 });
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) g.box(-4.3 + i * 1.9, 1.2, k * 1.46, 0.9, 0.7, 0.04, { color: 0xf2eee4 }).box(-4.3 + i * 1.9, 1.27, k * 1.49, 0.74, 0.56, 0.02, { color: 0x32434b, rough: 0.08, metal: 0.5 });
  for (let i = 0; i < 6; i++) g.ball(-3.6 + i * 1.2, 2.75, (i % 2) * 0.8 - 0.4, 0.3, { color: i % 3 ? 0x54803f : 0xc9566a, layer: LAYER.grass }, 0.8, 7);
  g.cyl(3.4, 2.5, 0.6, 0.12, 0.12, 0.9, { color: 0x33373a }, 8);
  return g.build();
}

function carGeometry(color: number) {
  const g = new Geo(), paint: Surface = { color, rough: 0.22, metal: 0.35 }, glass: Surface = { color: 0x1a2227, rough: 0.05, metal: 0.6 };
  const extrude = (pts: number[][], w: number, bevel: number, s: Surface) => {
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    g.add(new THREE.ExtrudeGeometry(shape, { depth: w - 2 * bevel, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 3 }).translate(0, 0, -w / 2 + bevel), s);
  };
  extrude([[-1.95, 0.35], [1.95, 0.35], [2.0, 0.62], [1.85, 0.8], [0.95, 0.92], [-1.8, 0.95], [-2.0, 0.75]], 1.72, 0.12, paint);
  extrude([[-1.55, 0.93], [1.0, 0.9], [0.35, 1.38], [-1.05, 1.42]], 1.5, 0.12, glass);
  extrude([[-1.05, 1.4], [0.32, 1.37], [0.2, 1.46], [-0.9, 1.48]], 1.4, 0.08, paint);
  for (const x of [-1.25, 1.25]) for (const z of [-0.78, 0.78]) {
    g.add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18).rotateX(Math.PI / 2).translate(x, 0.33, z), { color: 0x141517, rough: 0.85 });
    g.add(new THREE.CylinderGeometry(0.2, 0.2, 0.235, 12).rotateX(Math.PI / 2).translate(x, 0.33, z), { color: 0xb5babd, metal: 0.9, rough: 0.3 });
  }
  for (const z of [-0.6, 0.6]) g.box(2.03, 0.62, z, 0.05, 0.13, 0.3, { color: 0xfff4dc, glow: 1.2 }).box(-2.05, 0.68, z, 0.05, 0.12, 0.3, { color: 0xb01818, glow: 0.7 });
  return g.build();
}

function person(coat: number, trousers: number, hair: number) {
  const g = new Geo(), c: Surface = { color: coat, layer: LAYER.plaster }, t: Surface = { color: trousers }, skin: Surface = { color: 0xd9a583, rough: 0.7 };
  g.bar([0.13, 0.06, 0.08], [0, 0.88, 0.07], 0.065, t, 7).bar([-0.15, 0.06, -0.08], [0, 0.88, -0.07], 0.065, t, 7);
  g.box(0.18, 0, 0.08, 0.25, 0.08, 0.1, { color: 0x231c18 }).box(-0.1, 0, -0.08, 0.25, 0.08, 0.1, { color: 0x231c18 });
  g.add(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10).scale(0.85, 1, 1.15).translate(0, 1.12, 0), c).cyl(0, 0.72, 0, 0.2, 0.17, 0.3, c, 10);
  g.bar([0, 1.36, 0.21], [-0.12, 0.88, 0.25], 0.05, c, 6).bar([0, 1.36, -0.21], [0.14, 0.9, -0.25], 0.05, c, 6);
  g.ball(0, 1.63, 0, 0.105, skin, 1.2, 10).ball(-0.02, 1.68, 0, 0.112, { color: hair, rough: 0.9 }, 1.0, 10).cyl(0, 1.44, 0, 0.05, 0.05, 0.1, skin, 7);
  return g.build();
}

export function createLife(scene: THREE.Scene, material: THREE.Material) {
  const r = random(31), m = new THREE.Matrix4(), k = new THREE.Matrix4(), w = new THREE.Matrix4();
  const instanced = (g: THREE.BufferGeometry, n: number) => {
    const i = new THREE.InstancedMesh(g, material, n);
    i.castShadow = i.receiveShadow = true;
    i.frustumCulled = false;
    scene.add(i);
    return i;
  };
  const GULLS = 34, parts = gullParts();
  const body = instanced(parts[0]!, GULLS), inner = instanced(parts[1]!, GULLS * 2), outer = instanced(parts[2]!, GULLS * 2);
  const gulls = Array.from({ length: GULLS }, (_, i) => ({
    x: (r() - 0.5) * 110, z: 24 + r() * 26, y: 5 + r() * 24, rx: 12 + r() * 26, rz: 7 + r() * 12, w: (0.16 + r() * 0.14) * (r() < 0.5 ? 1 : -1), p: r() * 6.28, f: 5 + r() * 2.5, s: 1.05 + r() * 0.35,
    perch: i < 11 ? -52 + i * 9.6 + r() * 3 : null,
  }));

  const mesh = (g: THREE.BufferGeometry) => { const b = new THREE.Mesh(g, material); b.castShadow = b.receiveShadow = true; scene.add(b); return b; };
  const boats = [mesh(tourBoat()), mesh(tourBoat())];
  boats[1]!.rotation.y = Math.PI;
  const moored = [0x7a3a2c, 0x35586a, 0x4f6b45, 0xb58a3c].map((c, i) => { const b = mesh(houseBoat(c)); b.position.set([-62, -34, 22, 50][i]!, WATER_Y, QUAY + 3); return b; });

  const colors = [0x9a2c26, 0x2b4a66, 0xd8d6cf, 0x2a2d30, 0x55705c, 0xb8a06a];
  const lanes = colors.map((c) => instanced(carGeometry(c), 6));
  const parked = colors.map((_, c) => [0, 1, 2].map((i) => ({ x: -98 + (c + i * 6) * 11 + r() * 1.5, z: -10.5 })));
  const people = [[0x7a2f2f, 0x26303a, 0x3a2a1c], [0x2f4a5e, 0x5a5348, 0x8a6a3c], [0xc9a25a, 0x2a2a30, 0x1c1815], [0x4a5f48, 0x3a4456, 0x6a4a2c], [0xd8d2c6, 0x3f3530, 0x2a201a]].map(([a, b, c]) => instanced(person(a!, b!, c!), 7));
  const walkers = people.map(() => Array.from({ length: 7 }, (_, i) => ({ x: (r() - 0.5) * 120, z: i < 3 ? 8.6 + r() * 0.3 : i < 5 ? 15.6 + r() * 0.5 : -20.5 + r(), v: (0.9 + r() * 0.5) * (r() < 0.5 ? 1 : -1) })));
  const riderPeople = instanced(person(0x35506a, 0x2a2c30, 0x4a3526), 2), riderBikes = instanced(bikeGeometry(0x2e6a78), 2);

  let walked = 0;
  /** alarm 0–1: perched gulls take off and people stop while the ground shakes. panic: seconds since the first piece fell; people run off to both sides. */
  return (t: number, dt: number, alarm: number, panic: number, x = new THREE.Vector3()) => {
    walked += dt * (1 - alarm);
    gulls.forEach((g, i) => {
      const a = g.p + t * g.w * (1 + alarm * 0.6), rest = g.perch === null ? 0 : 1 - THREE.MathUtils.smoothstep(alarm, 0.02, 0.6);
      const fx = g.x + Math.cos(a) * g.rx, fz = g.z + Math.sin(a) * g.rz, fy = g.y + Math.sin(a * 2.3) * 1.6 + alarm * 5;
      const heading = Math.atan2(-Math.cos(a) * g.rz * g.w, -Math.sin(a) * g.rx * g.w);
      x.set(THREE.MathUtils.lerp(fx, g.perch ?? 0, rest), THREE.MathUtils.lerp(fy, 1.42, rest), THREE.MathUtils.lerp(fz, 16.85, rest));
      const glide = Math.sin(t * 0.35 + g.p * 3) > 0.15 - alarm ? 1 : 0.18, flap = Math.sin(t * g.f + g.p) * 0.55 * glide * (1 - rest);
      TRS(x.x, x.y + flap * -0.06, x.z, rest > 0.99 ? 0 : -Math.sign(g.w) * 0.3, rest > 0.9 ? -Math.PI / 2 + Math.sin(g.p * 5) * 0.7 : heading, 0, g.s, m);
      body.setMatrixAt(i, m);
      for (const s of [0, 1]) {
        const fold = rest * 1.35;
        k.makeScale(1, 1, s ? -1 : 1);
        w.makeRotationX(flap + 0.12 - fold * 0.9).setPosition(0, 0.05, -0.06);
        const wing = m.clone().multiply(k).multiply(w);
        inner.setMatrixAt(i * 2 + s, wing);
        w.makeRotationX(flap * 0.7 - 0.2 + fold * 0.2).setPosition(0, 0, -0.34);
        outer.setMatrixAt(i * 2 + s, wing.multiply(w).multiply(k.makeScale(1, 1, 1 - rest * 0.7)));
      }
    });
    for (const g of [body, inner, outer]) g.instanceMatrix.needsUpdate = true;

    const bob = (i: number) => Math.sin(t * 0.9 + i * 2) * 0.05 + Math.sin(t * 6 + i) * 0.12 * alarm;
    boats.forEach((b, i) => { const s = i ? -1 : 1; b.position.set((((t * 2.6 + i * 190) % 420) - 210) * s, WATER_Y + bob(i), i ? 50 : 36); b.rotation.x = bob(i + 3) * 0.25; });
    moored.forEach((b, i) => { b.position.y = WATER_Y + bob(i + 5) * 0.8; b.rotation.x = bob(i + 9) * 0.3; });
    lanes.forEach((l, c) => {
      parked[c]!.forEach((p, i) => l.setMatrixAt(i, TRS(p.x, 0.02, p.z, 0, i % 2 ? Math.PI : 0, 0, 1, m)));
      for (let i = 0; i < 3; i++) {
        const s = i % 2 ? -1 : 1, d = ((walked * (8 + c * 0.35) + c * 61 + i * 137) % 400) - 200;
        l.setMatrixAt(3 + i, TRS(d * s, 0.02, s > 0 ? -16.6 : -12.6, 0, s > 0 ? 0 : Math.PI, 0, 1, m));
      }
      l.instanceMatrix.needsUpdate = true;
    });
    people.forEach((p, c) => {
      walkers[c]!.forEach((q, i) => {
        const d = ((((q.x + walked * q.v + 65) % 130) + 130) % 130) - 65;
        const away = d < 0 ? -1 : 1, run = panic * (4.5 + (i % 3) * 0.6), sprint = panic > 0;
        p.setMatrixAt(i, TRS(d + away * run, 0.12 + Math.abs(Math.sin(walked * 5 + i)) * 0.03 * (1 - alarm), q.z, 0, (sprint ? away : q.v) > 0 ? 0 : Math.PI, (sprint ? -0.18 : 0) + Math.sin(walked * 5 + panic * 14 + i) * (sprint ? 0.09 : 0.03), 0.98, m));
      });
      p.instanceMatrix.needsUpdate = true;
    });
    for (let i = 0; i < 2; i++) {
      const d = (((walked * (4.2 + i) + i * 110) % 230) + 230) % 230 - 115;
      riderBikes.setMatrixAt(i, TRS(d, 0.02, 10.4 + i, 0, 0, 0, 1.05, m));
      riderPeople.setMatrixAt(i, TRS(d - 0.16, 0.2, 10.4 + i, 0, 0, -0.12, 0.98, m));
    }
    riderBikes.instanceMatrix.needsUpdate = riderPeople.instanceMatrix.needsUpdate = true;
  };
}
