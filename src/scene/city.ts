import * as THREE from 'three/webgpu';
import { attribute, float, instanceIndex, positionLocal, sin, texture, uv, varying, vec3 } from 'three/tsl';
import { random } from '../sim/ground';
import { Geo, type Surface } from './geo';
import { cityMaterial, state } from './materials';
import { LAYER, leafTexture } from './textures';

export const WATER_Y = -2.7;
export const QUAY = 17;
export const FAR_QUAY = 64;

const WALLS: [number, number][] = [
  [0xe3c08a, LAYER.plaster], [0xb0563f, LAYER.brick], [0xefe3cd, LAYER.plaster], [0xd59a7f, LAYER.plaster], [0x9aa9a0, LAYER.plaster],
  [0x8f4a39, LAYER.brick], [0xd9cdb6, LAYER.stone], [0xc7b06c, LAYER.plaster], [0xa9b7c0, LAYER.plaster], [0xc77a5a, LAYER.brick],
];
const ROOFS = [0xa8533a, 0x8f4632, 0xb5644a, 0x545e69, 0x6a4a3e];
const iron: Surface = { color: 0x23272a, rough: 0.5, metal: 0.4 };
const stone: Surface = { color: 0xc4bcab, layer: LAYER.stone };

function house(g: Geo, r: () => number, w: number, d: number, floors: number, detail: boolean) {
  const h = 3.9 + (floors - 1) * 3.15;
  const [color, layer] = WALLS[Math.floor(r() * WALLS.length)]!;
  const wall: Surface = { color, layer }, trim: Surface = { color: 0xeee6d6, layer: LAYER.plaster };
  g.box(0, 0, 0, w, h, d, wall);
  g.box(0, h - 0.12, 0, w + 0.3, 0.3, d + 0.7, trim).box(0, 3.55, d / 2, w, 0.22, 0.24, trim);
  const roof: Surface = { color: ROOFS[Math.floor(r() * ROOFS.length)]!, layer: LAYER.roof };
  const kind = r(), top = h + 0.18, hw = w / 2, hd = d / 2 + 0.3;
  if (kind < 0.45) {
    const rise = d * 0.36;
    g.quad([-hw, top, hd], [hw, top, hd], [hw, top + rise, 0], [-hw, top + rise, 0], roof).quad([hw, top, -hd], [-hw, top, -hd], [-hw, top + rise, 0], [hw, top + rise, 0], roof);
    for (const k of [-1, 1]) g.quad([k * hw, top, k * hd], [k * hw, top, -k * hd], [k * hw, top + rise, 0], [k * hw, top + rise, 0], wall);
  } else if (kind < 0.72) {
    const rise = Math.min(5, w * 0.62), z = d / 2 + 0.02;
    g.quad([hw, top - 0.2, z], [hw, top - 0.2, -z], [0, top + rise, -z], [0, top + rise, z], roof).quad([-hw, top - 0.2, -z], [-hw, top - 0.2, z], [0, top + rise, z], [0, top + rise, -z], roof);
    const steps = 6;
    for (const s of [1, -1]) for (let i = 0; i < steps; i++) g.box(0, top - 0.2 + (i * rise) / steps, s * (d / 2 - 0.1), w * (1 - i / steps), rise / steps + 0.3, 0.4, i === steps - 1 ? trim : wall);
  } else {
    const rise = 3, q = 1.5;
    const a = [[-hw, top, hd], [hw, top, hd], [hw, top, -hd], [-hw, top, -hd]], up = a.map((p) => [p[0]! - Math.sign(p[0]!) * q * 0.4, top + rise, p[2]! - Math.sign(p[2]!) * q]);
    for (let i = 0; i < 4; i++) g.quad(a[i]!, a[(i + 1) % 4]!, up[(i + 1) % 4]!, up[i]!, { ...roof, color: 0x55616d });
    g.quad(up[0]!, up[1]!, up[2]!, up[3]!, { color: 0x7a8084 });
  }
  g.box(w * 0.28, top, -d * 0.12, 0.9, 3.9, 0.7, { color: 0x9a5540, layer: LAYER.brick });
  const n = Math.max(2, Math.round(w / 2.6)), glass: Surface = { color: 0x2b363d, rough: 0.08, metal: 0.55 }, warm: Surface = { color: 0x8a6a42, rough: 0.12, metal: 0.4, glow: 0.35 };
  const frame: Surface = { color: r() < 0.7 ? 0xf0ebdf : 0x3c4a44 };
  const shutter = r() < 0.4 ? [0x4a6b5c, 0x5a7690, 0x7a4a3a][Math.floor(r() * 3)]! : 0;
  for (const side of [1, -1]) g.at(0, 0, 0, side === 1 ? 0 : Math.PI, () => {
    const z = d / 2;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (w - 0.6), shop = f === 0 && side === 1;
      const y = f ? 3.9 + (f - 1) * 3.15 + 0.75 : shop ? 0.5 : 0.95, ww = shop ? (w - 0.6) / n - 0.5 : 1.05, wh = shop ? 2.45 : 1.75;
      if (shop && i === n >> 1) { g.box(x, 0, z + 0.02, 1.15, 2.7, 0.1, frame).box(x, 0.1, z + 0.08, 0.95, 2.4, 0.03, { color: 0x3d2a20, layer: LAYER.wood }); continue; }
      g.box(x, y, z + 0.03, ww + 0.22, wh + 0.2, 0.08, frame).box(x, y + 0.1, z + 0.075, ww, wh, 0.02, r() < 0.16 ? warm : glass);
      if (!detail) continue;
      g.box(x, y + 0.1, z + 0.09, 0.05, wh, 0.03, frame).box(x, y - 0.08, z + 0.1, ww + 0.36, 0.09, 0.24, trim);
      if (shutter && f) for (const k of [-1, 1]) g.box(x + k * 0.85, y + 0.05, z + 0.05, 0.45, wh + 0.1, 0.05, { color: shutter });
    }
    if (side === 1 && detail && r() < 0.5) {
      const c = [0x9a3a30, 0x2f5f50, 0x31507a, 0xb8862f][Math.floor(r() * 4)]!;
      g.quad([-w / 2 + 0.4, 2.75, z + 1.5], [w / 2 - 0.4, 2.75, z + 1.5], [w / 2 - 0.4, 3.35, z + 0.1], [-w / 2 + 0.4, 3.35, z + 0.1], { color: c, layer: LAYER.plaster });
    }
  });
}

function row(g: Geo, r: () => number, x0: number, x1: number, z: number, turn: number, detail: boolean, min = 4, max = 6) {
  let x = x0;
  while (x1 - x > 3) {
    let w = 7 + r() * 3.6;
    if (x1 - x - w < 6) w = x1 - x;
    if (w > 11.5) w /= 2;
    g.at(x + w / 2, 0, z, turn, () => house(g, r, w - 0.02, 11, min + Math.floor(r() * (max - min + 1)), detail));
    x += w;
  }
}

function church(g: Geo) {
  const wall: Surface = { color: 0xd3c6ad, layer: LAYER.stone }, copper: Surface = { color: 0x6fa595, layer: LAYER.metal, metal: 0.3 };
  const dark: Surface = { color: 0x2a3038, rough: 0.2, metal: 0.4 };
  g.box(0, 0, 0, 13, 17, 34, wall);
  g.quad([7, 17, 17.2], [7, 17, -17.2], [0, 25, -17.2], [0, 25, 17.2], copper).quad([-7, 17, -17.2], [-7, 17, 17.2], [0, 25, 17.2], [0, 25, -17.2], copper);
  g.quad([-6.5, 17, 17], [6.5, 17, 17], [0, 25, 17], [0, 25, 17], wall).quad([6.5, 17, -17], [-6.5, 17, -17], [0, 25, -17], [0, 25, -17], wall);
  g.box(0, 0, 20, 9, 38, 9, wall).box(0, 37.6, 20, 9.8, 0.8, 9.8, wall).box(0, 24, 20, 9.5, 0.6, 9.5, wall);
  for (const k of [0, 1, 2, 3]) g.at(0, 0, 20, (k * Math.PI) / 2, () => {
    g.box(-1.7, 27, 4.5, 1.7, 7, 0.1, dark).box(1.7, 27, 4.5, 1.7, 7, 0.1, dark);
    g.cyl(0, 0, 0, 0.01, 0.01, 0.01, dark, 3).add(new THREE.CylinderGeometry(1.5, 1.5, 0.15, 28).rotateX(Math.PI / 2).translate(0, 21, 4.55), { color: 0xf3ecd8 });
    g.box(0.25, 21, 4.66, 0.14, 1.1, 0.04, dark).box(0.4, 20.95, 4.66, 0.9, 0.12, 0.04, dark);
  });
  g.add(new THREE.ConeGeometry(6, 21, 8).rotateY(Math.PI / 8).translate(0, 48.9, 20), copper).cyl(0, 59, 20, 0.09, 0.09, 3, { color: 0xd8b04a, metal: 1, rough: 0.3 }, 6);
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) g.box(k * 6.53, 5, -14 + i * 5.4, 0.1, 8, 1.6, dark).box(k * 7.1, 0, -11.3 + i * 5.4, 1.3, 13, 0.9, wall);
}

function lamp(g: Geo, x: number, z: number) {
  g.cyl(x, 0, z, 0.2, 0.13, 0.7, iron, 10).cyl(x, 0.7, z, 0.065, 0.045, 3.3, iron, 8).box(x, 3.95, z, 0.6, 0.05, 0.05, iron);
  g.cyl(x, 4.05, z, 0.12, 0.21, 0.45, { color: 0xffe2ac, glow: 1.5, rough: 0.3 }, 6).cyl(x, 4.5, z, 0.27, 0.04, 0.25, iron, 6);
}

function bench(g: Geo, x: number, z: number, turn: number) {
  const w: Surface = { color: 0x8a5a35, layer: LAYER.wood };
  g.at(x, 0, z, turn, () => {
    for (let i = 0; i < 4; i++) g.box(0, 0.45, -0.2 + i * 0.13, 1.9, 0.04, 0.1, w);
    for (let i = 0; i < 3; i++) g.box(0, 0.62 + i * 0.14, -0.3 - i * 0.03, 1.9, 0.1, 0.035, w);
    for (const k of [-0.8, 0.8]) g.box(k, 0, -0.05, 0.06, 0.45, 0.45, iron).box(k, 0.45, -0.32, 0.05, 0.55, 0.05, iron);
  });
}

function cafe(g: Geo, x: number, z: number, c: number) {
  const metal: Surface = { color: 0x3a4244, metal: 0.5, rough: 0.5 };
  g.cyl(x, 0, z, 0.26, 0.26, 0.04, metal).cyl(x, 0, z, 0.035, 0.035, 2.5, metal, 8).cyl(x, 0.72, z, 0.45, 0.45, 0.03, { color: 0xe9e2d2, rough: 0.3 }, 20);
  g.add(new THREE.ConeGeometry(1.45, 0.55, 8, 1).translate(x, 2.55, z), { color: c, layer: LAYER.plaster });
  for (let i = 0; i < 3; i++) g.at(x, 0, z, i * 2.1 + x, () => {
    g.box(0, 0.44, 0.85, 0.42, 0.04, 0.42, { color: 0xb58a55, layer: LAYER.wood }).box(0, 0.5, 1.05, 0.42, 0.42, 0.03, { color: 0xb58a55, layer: LAYER.wood });
    for (const a of [-0.18, 0.18]) for (const b of [0.67, 1.03]) g.box(a, 0, b, 0.03, 0.44, 0.03, metal);
  });
}

function bridge(g: Geo, x: number) {
  const len = FAR_QUAY - QUAY + 4, spans = 4, s: Surface = { color: 0xcbbfa8, layer: LAYER.stone };
  const shape = new THREE.Shape().moveTo(-len / 2, 0.05).lineTo(-len / 2, WATER_Y - 2);
  const w = len / spans, pier = 1.3;
  for (let i = 0; i < spans; i++) {
    const a = -len / 2 + i * w;
    shape.lineTo(a + pier, WATER_Y - 2).lineTo(a + pier, WATER_Y + 0.2);
    shape.absellipse(a + w / 2, WATER_Y + 0.2, w / 2 - pier, 2.9, Math.PI, 0, true);
    shape.lineTo(a + w - pier, WATER_Y - 2);
  }
  shape.lineTo(len / 2, WATER_Y - 2).lineTo(len / 2, 0.05).quadraticCurveTo(0, 3.2, -len / 2, 0.05);
  const body = new THREE.ExtrudeGeometry(shape, { depth: 10, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -5).rotateY(Math.PI / 2);
  g.add(body, s, new THREE.Matrix4().makeTranslation(x, 0, (QUAY + FAR_QUAY) / 2));
  const y = (t: number) => 0.05 + 4 * t * (1 - t) * 1.575;
  for (let i = 0; i < 40; i++) {
    const t0 = i / 40, t1 = (i + 1) / 40, z0 = QUAY - 2 + t0 * len, z1 = QUAY - 2 + t1 * len;
    for (const k of [-1, 1]) {
      g.box(x + k * 4.8, Math.min(y(t0), y(t1)) - 0.1, (z0 + z1) / 2, 0.4, 1.15, z1 - z0 + 0.02, s);
      if (i % 8 === 4) lamp(g, x + k * 4.8, (z0 + z1) / 2);
    }
    g.quad([x - 4.6, y(t0) + 0.03, z0], [x - 4.6, y(t1) + 0.03, z1], [x + 4.6, y(t1) + 0.03, z1], [x + 4.6, y(t0) + 0.03, z0], { color: 0x9b968c, layer: LAYER.cobble });
  }
}

const slab = (g: Geo, x0: number, x1: number, z0: number, z1: number, y: number, s: Surface) => g.box((x0 + x1) / 2, y - 0.3, (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0, s);

/** Trees and bikes that go down when debris lands on them. */
export const crushable: THREE.InstancedMesh[] = [];

export function createCity(scene: THREE.Scene) {
  const material = cityMaterial();
  const mesh = (g: Geo, cast = true) => {
    const m = new THREE.Mesh(g.build(), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const r = random(11), E = 700;
  const ground = new Geo();
  const cobble: Surface = { color: 0xa39c90, layer: LAYER.cobble }, walk: Surface = { color: 0xc9c2b4, layer: LAYER.stone };
  const asphalt: Surface = { color: 0x5c5e61, layer: LAYER.asphalt }, paving: Surface = { color: 0xb57a62, layer: LAYER.brick };
  slab(ground, -E, E, -900, QUAY, 0, cobble);
  slab(ground, -E, E, 6.6, 9, 0.15, walk);
  slab(ground, -E, E, 9.25, 12.6, 0.02, asphalt);
  slab(ground, -E, E, 9, 9.25, 0.16, stone);
  slab(ground, -E, E, 12.6, 12.8, 0.1, stone);
  slab(ground, -E, E, 12.8, 16.2, 0.06, paving);
  slab(ground, -E, E, 16.2, 17.15, 0.22, stone);
  for (let i = 0; i < 168; i++) ground.box(-E + 4 + i * 8.3, 0.0, 10.95, 2.6, 0.026, 0.1, { color: 0xe9e6dc });
  slab(ground, -E, E, -9.4, -6.6, 0.15, walk);
  slab(ground, -E, E, -19, -9.4, 0.02, asphalt);
  slab(ground, -E, E, -22, -19, 0.15, walk);
  for (let i = 0; i < 232; i++) ground.box(-E + 3 + i * 6, 0, -14.2, 3, 0.026, 0.13, { color: 0xf0ede4 });
  for (const x of [-26, 0, 26]) for (let i = 0; i < 8; i++) ground.box(x - 3.2 + i * 0.95, 0, -14.2, 0.5, 0.028, 8.6, { color: 0xf0ede4 });
  ground.box(0, WATER_Y - 3, QUAY + 0.05, E * 2, 2.95 - WATER_Y, 0.3, { color: 0xa79f8e, layer: LAYER.stone });
  slab(ground, -E, E, FAR_QUAY, 900, 0, cobble);
  slab(ground, -E, E, FAR_QUAY + 5, FAR_QUAY + 11, 0.03, asphalt);
  ground.box(0, WATER_Y - 3, FAR_QUAY - 0.05, E * 2, 2.95 - WATER_Y, 0.3, { color: 0xa79f8e, layer: LAYER.stone });
  ground.box(0, 0, FAR_QUAY + 0.3, E * 2, 0.9, 0.35, stone);
  mesh(ground, false);

  const houses = new Geo(), distant = new Geo();
  for (const s of [-1, 1]) {
    row(houses, r, s > 0 ? 58 : -78, s > 0 ? 78 : -58, 0, 0, true);
    row(distant, r, s > 0 ? 94 : -190, s > 0 ? 190 : -94, 0, 0, false);
  }
  const streets = [-216, -160, -104, -52, 0, 52, 104, 160, 216];
  for (let k = 0; k < 4; k++) {
    const z = -22 - k * 42;
    for (let i = 0; i < streets.length - 1; i++) {
      const a = streets[i]! + 5, b = streets[i + 1]! - 5, near = k === 0 && Math.abs(a + b) < 220;
      if (k === 1 && i === 4) { distant.at((a + b) / 2, 0, z - 22, 0, () => church(distant)); continue; }
      row(near ? houses : distant, r, a, b, z - 5.5, 0, near, 4, 6 - (k > 1 ? 0 : 1));
      row(distant, r, a, b, z - 27.5, Math.PI, false, 3, 5);
    }
  }
  for (let i = 0; i < streets.length - 1; i++) {
    row(distant, r, streets[i]! + 4, streets[i + 1]! - 4, FAR_QUAY + 20.5, Math.PI, true, 3, 6);
    row(distant, r, streets[i]! + 4, streets[i + 1]! - 4, FAR_QUAY + 50, Math.PI, false, 4, 6);
  }
  mesh(houses);
  mesh(distant);

  const props = new Geo();
  for (let x = -96; x <= 96; x += 13) { lamp(props, x + 6.5, 13.2); lamp(props, x + 2, -9.9); lamp(props, x, FAR_QUAY + 2); }
  for (let x = -120; x <= 120; x += 2.4) {
    if (Math.abs(x - 86) < 6) continue;
    props.box(x, 0.2, 16.85, 0.07, 1, 0.07, iron);
    for (let i = 1; i < 6; i++) props.box(x + i * 0.4, 0.35, 16.85, 0.022, 0.8, 0.022, iron);
    props.box(x + 1.2, 1.15, 16.85, 2.4, 0.05, 0.06, iron).box(x + 1.2, 0.33, 16.85, 2.4, 0.03, 0.03, iron);
  }
  for (const x of [-45, -20, 5, 31, 57]) bench(props, x, 15.7, 0);
  [[-30.5, 7.9, 0x2f6a55], [-34, 7.8, 0x2f6a55], [-17, 7.8, 0xa03a2e], [-7.4, 7.9, 0xa03a2e], [35, 7.8, 0xc08a35], [43.5, 7.9, 0xc08a35], [-26, 2, 0xe6dcc4], [-26, -2, 0xe6dcc4], [26, 1, 0xd8c9a8]].forEach(([x, z, c]) => cafe(props, x!, z!, c!));
  for (const x of [-26, 0, 26]) for (const z of [6.8, -6.8]) for (const k of [-3, -1, 1, 3]) props.cyl(x + k, 0, z, 0.12, 0.09, 0.85, iron, 8).ball(x + k, 0.88, z, 0.12, iron, 1, 8);
  for (let x = -68; x < 70; x += 9.2) for (let i = 0; i < 6; i++) {
    const p = x + i * 0.72;
    props.bar([p, 0.05, 13.75], [p, 0.8, 13.75], 0.025, iron).bar([p, 0.8, 13.75], [p, 0.8, 14.5], 0.025, iron).bar([p, 0.8, 14.5], [p, 0.05, 14.5], 0.025, iron);
  }
  bridge(props, 86);
  bridge(props, -128);
  mesh(props);

  const trees: [number, number, number][] = [];
  for (let x = -122; x <= 122; x += 9.2) if (Math.abs(x + 4.2 - 86) > 7) trees.push([x + 4.4, 15.2, 0.62 + r() * 0.16]);
  for (let x = -140; x <= 140; x += 11) { if (Math.min(...[-26, 0, 26, -52, 52].map((s) => Math.abs(x - s))) > 5) trees.push([x, -20, 0.62 + r() * 0.2]); trees.push([x + 4, FAR_QUAY + 3, 0.7 + r() * 0.25]); }
  for (let k = 0; k < 14; k++) trees.push([12 + r() * 28, -72 - r() * 16, 0.8 + r() * 0.3]);
  createTrees(scene, material, trees);
  createBikes(scene, material);
  return { material };
}

function createTrees(scene: THREE.Scene, material: THREE.Material, spots: [number, number, number][]) {
  const r = random(77), trunk = new Geo(), bark: Surface = { color: 0x6b5644, layer: LAYER.concrete };
  trunk.cyl(0, 0, 0, 0.26, 0.17, 3.6, bark, 9);
  const blobs: number[][] = [[0, 7.4, 0, 2.3]];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, d = 1.5 + r() * 0.8, y = 4.9 + r() * 3;
    blobs.push([Math.cos(a) * d, y, Math.sin(a) * d, 1.45 + r() * 0.5]);
    trunk.bar([0, 3.1 + r() * 0.5, 0], [Math.cos(a) * d * 0.8, y - 0.3, Math.sin(a) * d * 0.8], 0.07, bark, 5);
  }
  const card = new THREE.PlaneGeometry(1.25, 1.25), position: number[] = [], normal: number[] = [], uvs: number[] = [], tint: number[] = [], index: number[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), c = new THREE.Vector3(0, 6.2, 0), v = new THREE.Vector3(), one = new THREE.Vector3();
  for (const [x, y, z, s] of blobs) for (let i = 0; i < 88; i++) {
    const u = r() * 2 - 1, a = r() * 6.28, rr = s! * Math.cbrt(0.35 + 0.65 * r()), k = Math.sqrt(1 - u * u);
    p.set(x! + Math.cos(a) * k * rr, y! + u * rr * 0.85, z! + Math.sin(a) * k * rr);
    m.compose(p, q.setFromEuler(e.set(r() * 6.28, r() * 6.28, r() * 6.28)), one.setScalar(0.75 + r() * 0.5));
    const b = position.length / 3, shade = 0.55 + 0.45 * THREE.MathUtils.clamp(p.distanceTo(c) / 3.4, 0, 1) * (0.7 + 0.3 * THREE.MathUtils.clamp((p.y - 4) / 4, 0, 1)), hue = r();
    for (let j = 0; j < 4; j++) {
      v.fromBufferAttribute(card.attributes.position!, j).applyMatrix4(m);
      position.push(v.x, v.y, v.z);
      v.sub(c).normalize();
      normal.push(v.x, v.y, v.z);
      uvs.push(card.attributes.uv!.getX(j), card.attributes.uv!.getY(j));
      tint.push((0.36 + 0.16 * hue) * shade, (0.56 + 0.08 * hue) * shade, 0.15 * shade);
    }
    index.push(b, b + 2, b + 1, b + 2, b + 3, b + 1);
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  leaves.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  leaves.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  leaves.setIndex(index);
  const map = leafTexture(), leaf = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  const sample = texture(map, uv());
  leaf.colorNode = sample.rgb.mul(varying(attribute('tint', 'vec3') as never)) as never;
  leaf.opacityNode = sample.a as never;
  leaf.alphaTest = 0.45;
  const phase = float(instanceIndex).mul(1.7), h = positionLocal.y.div(8).max(0);
  leaf.positionNode = positionLocal.add(vec3(
    sin(state.time.mul(1.3).add(phase).add(positionLocal.y.mul(0.5))).mul(0.07).add(sin(state.time.mul(9).add(phase)).mul(state.shake).mul(0.35)).mul(h.mul(h)), 0,
    sin(state.time.mul(1.7).add(phase).add(positionLocal.x)).mul(0.05).mul(h)));
  const a = new THREE.InstancedMesh(trunk.build(), material, spots.length), b = new THREE.InstancedMesh(leaves, leaf, spots.length);
  spots.forEach(([x, z, s], i) => {
    m.compose(p.set(x, 0.05, z), q.setFromEuler(e.set(0, r() * 6.28, 0)), one.setScalar(s * 1.05));
    a.setMatrixAt(i, m);
    b.setMatrixAt(i, m);
  });
  for (const t of [a, b]) { t.castShadow = t.receiveShadow = true; t.frustumCulled = false; scene.add(t); crushable.push(t); }
}

export function bikeGeometry(color: number) {
  const g = new Geo(), f: Surface = { color, rough: 0.35, metal: 0.3 }, black: Surface = { color: 0x17181a, rough: 0.7 }, chrome: Surface = { color: 0xc5c9cc, rough: 0.25, metal: 1 };
  for (const x of [-0.53, 0.55]) {
    g.add(new THREE.TorusGeometry(0.33, 0.02, 6, 22).translate(x, 0.35, 0), black).add(new THREE.TorusGeometry(0.305, 0.009, 4, 22).translate(x, 0.35, 0), chrome);
    for (let i = 0; i < 7; i++) { const a = (i * Math.PI) / 7; g.bar([x - Math.cos(a) * 0.3, 0.35 - Math.sin(a) * 0.3, 0], [x + Math.cos(a) * 0.3, 0.35 + Math.sin(a) * 0.3, 0], 0.003, chrome, 3); }
    g.add(new THREE.TorusGeometry(0.37, 0.018, 4, 12, 2.2).rotateZ(0.5).translate(x, 0.35, 0), f);
  }
  const bb = [-0.08, 0.32, 0], seat = [-0.22, 0.86, 0], head = [0.38, 0.86, 0];
  g.bar(bb, seat, 0.017, f).bar(bb, [0.42, 0.66, 0], 0.02, f).bar([-0.2, 0.78, 0], head, 0.017, f).bar(head, [0.55, 0.35, 0], 0.016, f);
  g.bar(bb, [-0.53, 0.35, 0], 0.012, f).bar([-0.2, 0.76, 0], [-0.53, 0.35, 0], 0.01, f).bar(head, [0.35, 1.04, 0], 0.013, chrome);
  g.bar([0.35, 1.04, 0], [0.27, 1.05, 0.27], 0.012, chrome).bar([0.35, 1.04, 0], [0.27, 1.05, -0.27], 0.012, chrome).bar([0.27, 1.05, 0.27], [0.14, 1.04, 0.28], 0.017, black).bar([0.27, 1.05, -0.27], [0.14, 1.04, -0.28], 0.017, black);
  g.ball(-0.25, 0.93, 0, 0.12, { color: 0x4a2f20, rough: 0.6 }, 0.4, 10).bar(seat, [-0.25, 0.92, 0], 0.013, chrome).cyl(-0.08, 0.25, 0.04, 0.09, 0.09, 0.012, chrome, 14);
  g.box(-0.55, 0.74, 0, 0.42, 0.02, 0.14, black).bar([-0.53, 0.35, 0.07], [-0.6, 0.74, 0.07], 0.007, black).bar([-0.53, 0.35, -0.07], [-0.6, 0.74, -0.07], 0.007, black);
  g.box(0.56, 0.86, 0, 0.26, 0.2, 0.32, { color: 0x9a7244, layer: LAYER.wood });
  return g.build();
}

function createBikes(scene: THREE.Scene, material: THREE.Material) {
  const r = random(5), spots: THREE.Matrix4[][] = [[], [], [], [], []], e = new THREE.Euler();
  const put = (x: number, z: number, turn: number, lean = 0) => spots[Math.floor(r() * 5)]!.push(new THREE.Matrix4().compose(
    new THREE.Vector3(x, 0.07, z), new THREE.Quaternion().setFromEuler(e.set(lean, turn, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
  for (let x = -68; x < 70; x += 9.2) for (let i = 0; i < 6; i++) if (r() < 0.82) put(x + i * 0.72 + 0.12, 14.1 + r() * 0.12, Math.PI / 2 + (r() < 0.3 ? Math.PI : 0) + (r() - 0.5) * 0.12, (r() - 0.5) * 0.16);
  for (const x of [-50, -16, 10, 22, 48]) put(x, 16.45, (r() - 0.5) * 0.06, 0.1);
  [0x23282c, 0xb23a30, 0x2e6a78, 0xd9b24a, 0x54744f].forEach((c, i) => {
    const m = new THREE.InstancedMesh(bikeGeometry(c), material, spots[i]!.length);
    spots[i]!.forEach((s, k) => m.setMatrixAt(k, s));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    crushable.push(m);
  });
}
