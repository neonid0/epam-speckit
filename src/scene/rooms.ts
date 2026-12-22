import type { Geo, Surface } from './geo';
import { LAYER } from './textures';

const F = 0; // furniture rides rigidly on its floor
const wood = (color: number): Surface => ({ color, layer: LAYER.wood, rough: 1, bend: F });
const cloth = (color: number): Surface => ({ color, layer: LAYER.plaster, rough: 1, bend: F });
const paint = (color: number, rough = 0.6): Surface => ({ color, rough, bend: F });
const steel: Surface = { color: 0xb8bcc0, layer: LAYER.metal, metal: 0.9, bend: F };
const dark: Surface = { color: 0x1a1c20, rough: 0.35, bend: F };
const white: Surface = { color: 0xf2f0ea, rough: 0.35, bend: F };
const lampGlow: Surface = { color: 0xffe2b0, glow: 3.2, bend: F };

/** Rooms are drawn from their back wall (z = 0) towards the viewer (+z), centred on x, floor at y = 0. */
type Room = (g: Geo, w: number) => void;

function shell(g: Geo, w: number, depth: number, wall: number, floor: Surface, h: number) {
  g.box(0, 0, 0.01, w, h, 0.02, { color: wall, layer: LAYER.plaster });
  g.box(0, 0, depth / 2, w, 0.03, depth, { ...floor, bend: F });
  g.box(0, 0.03, 0.035, w, 0.1, 0.03, { color: 0xefe9dd });
}

function pendant(g: Geo, x: number, z: number, h: number, drop = 0.7) {
  g.box(x, h - drop, z, 0.015, drop, 0.015, { ...dark, bend: 1 });
  g.cyl(x, h - drop - 0.2, z, 0.2, 0.07, 0.2, { ...paint(0x3a3f45), bend: 1 }, 12);
  g.ball(x, h - drop - 0.2, z, 0.08, { ...lampGlow, bend: 1 }, 1, 8);
}

function picture(g: Geo, x: number, y: number, w: number, h: number, c: number, c2: number) {
  g.box(x, y, 0.04, w, h, 0.03, wood(0x54381f));
  g.box(x, y + 0.04, 0.058, w - 0.08, h - 0.08, 0.01, paint(c));
  g.box(x + w * 0.1, y + 0.07, 0.066, w * 0.4, h * 0.45, 0.006, paint(c2));
}

function plant(g: Geo, x: number, z: number, s = 1) {
  g.cyl(x, 0.03, z, 0.14 * s, 0.19 * s, 0.32 * s, paint(0xb8663f, 0.9), 10);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.28 * s;
    g.bar([x, 0.32 * s, z], [x + Math.cos(a) * r, (0.75 + (i % 4) * 0.13) * s, z + Math.sin(a) * r * 0.7], 0.012, paint(0x3f6b35));
    g.ball(x + Math.cos(a) * r, (0.75 + (i % 4) * 0.13) * s, z + Math.sin(a) * r * 0.7, 0.13 * s, paint(0x3f7a3a, 0.8), 0.5, 7);
  }
}

function chair(g: Geo, x: number, z: number, turn: number, c: number) {
  g.at(x, 0.03, z, turn, () => {
    for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) g.box(a, 0, b, 0.04, 0.44, 0.04, wood(c));
    g.box(0, 0.44, 0, 0.44, 0.05, 0.44, wood(c));
    g.box(0, 0.49, -0.2, 0.42, 0.46, 0.04, wood(c));
  });
}

function books(g: Geo, x: number, y: number, z: number, w: number, seed: number) {
  const colors = [0x7a2f2a, 0x2f4f6b, 0xc9a24a, 0x3f5f45, 0xd8cfba, 0x5a3f6a, 0x9a5a30];
  for (let i = 0, p = 0; p < w - 0.06; i++) {
    const t = 0.035 + ((i * 7 + seed * 5) % 5) * 0.009;
    g.box(x - w / 2 + p + t / 2, y, z, t, 0.2 + ((i * 3 + seed) % 4) * 0.025, 0.17, paint(colors[(i * 3 + seed) % 7]!, 0.8));
    p += t + 0.003;
    if ((i + seed) % 9 === 8) p += 0.12;
  }
}

function bookcase(g: Geo, x: number, w: number, seed: number) {
  const c = wood(0x6a4527);
  g.box(x - w / 2, 0.03, 0.2, 0.04, 2.1, 0.32, c).box(x + w / 2, 0.03, 0.2, 0.04, 2.1, 0.32, c).box(x, 0.03, 0.05, w, 2.1, 0.02, c);
  for (let i = 0; i < 6; i++) {
    g.box(x, 0.06 + i * 0.41, 0.2, w, 0.03, 0.32, c);
    if (i < 5) books(g, x, 0.09 + i * 0.41, 0.2, w - 0.06, seed + i);
  }
}

const living = (sofa: number, wall: number, rug: number, H: number): Room => (g, w) => {
  shell(g, w, 4.5, wall, { color: 0xc09060, layer: LAYER.wood, rough: 0.8 }, H);
  g.box(0.2, 0.03, 1.5, 2.7, 0.015, 1.7, cloth(rug)).box(0.2, 0.034, 1.5, 2.3, 0.015, 1.3, cloth(0xe5dcc8));
  const s = cloth(sofa);
  g.box(-0.5, 0.12, 0.62, 2.1, 0.3, 0.85, s).box(-0.5, 0.42, 0.28, 2.1, 0.42, 0.2, s);
  g.box(-1.6, 0.12, 0.62, 0.2, 0.5, 0.85, s).box(0.6, 0.12, 0.62, 0.2, 0.5, 0.85, s);
  g.box(-1.0, 0.42, 0.68, 0.95, 0.13, 0.65, s).box(0, 0.42, 0.68, 0.95, 0.13, 0.65, s);
  g.box(-1.2, 0.55, 0.48, 0.42, 0.34, 0.14, cloth(0xd99a3c)).box(0.25, 0.55, 0.48, 0.4, 0.32, 0.14, cloth(0xe8e2d2));
  g.box(-0.4, 0.33, 1.65, 1.1, 0.05, 0.55, wood(0x5c3b22));
  for (const a of [-0.88, 0.08]) for (const b of [1.44, 1.86]) g.box(a, 0.03, b, 0.045, 0.3, 0.045, wood(0x5c3b22));
  g.box(-0.6, 0.38, 1.6, 0.26, 0.035, 0.2, paint(0x9a3f35)).cyl(-0.1, 0.38, 1.7, 0.035, 0.045, 0.1, white, 8);
  picture(g, -0.5, 1.35, 1.15, 0.75, 0x7fa0b0, 0xd9b26a);
  bookcase(g, w / 2 - 0.65, 0.95, sofa % 7);
  g.cyl(-w / 2 + 0.32, 0.03, 0.5, 0.15, 0.15, 0.03, dark).bar([-w / 2 + 0.32, 0.05, 0.5], [-w / 2 + 0.32, 1.5, 0.5], 0.014, dark);
  g.cyl(-w / 2 + 0.32, 1.45, 0.5, 0.2, 0.13, 0.28, { color: 0xffe4b8, glow: 1.6, bend: F }, 14);
  pendant(g, 0.2, 1.7, H);
};

const kitchen = (front: number, wall: number, H: number): Room => (g, w) => {
  shell(g, w, 4.5, wall, { color: 0xd8d2c4, layer: LAYER.tiles }, H);
  const run = w - 0.95;
  const x0 = -w / 2 + 0.1;
  g.box(x0 + run / 2, 0.03, 0.34, run, 0.08, 0.5, dark);
  const n = Math.max(3, Math.round(run / 0.6));
  for (let i = 0; i < n; i++) {
    const x = x0 + (run / n) * (i + 0.5);
    if (i === 1) {
      g.box(x, 0.11, 0.35, run / n - 0.01, 0.74, 0.58, steel).box(x, 0.24, 0.645, run / n - 0.12, 0.4, 0.01, dark);
      for (const a of [-0.13, 0.13]) for (const b of [0.22, 0.48]) g.cyl(x + a, 0.9, b, 0.09, 0.09, 0.012, dark, 12);
      g.box(x, 1.55, 0.27, 0.55, 0.14, 0.45, steel).box(x, 1.69, 0.18, 0.25, H - 1.69, 0.25, steel);
    } else {
      g.box(x, 0.11, 0.35, run / n - 0.012, 0.74, 0.57, paint(front)).box(x, 0.74, 0.645, 0.18, 0.018, 0.02, steel);
      g.box(x, 1.5, 0.2, run / n - 0.012, 0.7, 0.34, paint(front)).box(x, 1.54, 0.378, 0.16, 0.016, 0.014, steel);
    }
  }
  g.box(x0 + run / 2, 0.85, 0.36, run, 0.045, 0.63, { color: 0x55524e, layer: LAYER.concrete, rough: 0.4, bend: F });
  g.box(x0 + run / 2, 0.9, 0.03, run, 0.58, 0.02, { color: 0xe9efe9, layer: LAYER.tiles, bend: F });
  g.box(w / 2 - 0.42, 0.03, 0.4, 0.68, 1.95, 0.68, { ...steel, rough: 0.8 }).box(w / 2 - 0.42, 1.25, 0.745, 0.66, 0.012, 0.01, dark);
  g.bar([w / 2 - 0.68, 0.7, 0.77], [w / 2 - 0.68, 1.18, 0.77], 0.012, steel);
  if (w > 3) {
    g.box(-0.1, 0.73, 1.75, 1.35, 0.04, 0.8, wood(0xa87443));
    for (const a of [-0.7, 0.5]) for (const b of [1.42, 2.08]) g.box(a, 0.03, b, 0.06, 0.7, 0.06, wood(0xa87443));
    chair(g, -0.45, 1.22, 0, 0x7d5230); chair(g, 0.25, 1.22, 0, 0x7d5230); chair(g, -1.05, 1.75, Math.PI / 2, 0x7d5230); chair(g, 0.85, 1.75, -Math.PI / 2, 0x7d5230);
    g.cyl(-0.1, 0.77, 1.75, 0.1, 0.16, 0.07, paint(0xe6e0d0), 12);
    for (let i = 0; i < 4; i++) g.ball(-0.16 + (i % 2) * 0.11, 0.85, 1.7 + (i >> 1) * 0.09, 0.045, paint([0xc9402f, 0xe0a030, 0x7fa83f, 0xc9402f][i]!), 1, 8);
    pendant(g, -0.1, 1.75, H, 0.9);
  } else g.box(0, H - 0.05, 1.4, 0.4, 0.04, 0.4, { ...lampGlow, bend: 1 });
};

const bedroom = (cover: number, wall: number, H: number, kid = false): Room => (g, w) => {
  shell(g, w, 4.5, wall, { color: 0xd0a878, layer: LAYER.wood, rough: 0.9 }, H);
  const bw = kid ? 1.0 : 1.6, x = kid ? -w / 2 + 0.8 : -0.45;
  g.box(x, 0.03, 0.08, bw + 0.12, 1.05, 0.07, wood(0x7a5230)).box(x, 0.12, 1.1, bw + 0.06, 0.2, 2.0, wood(0x7a5230));
  g.box(x, 0.32, 1.1, bw, 0.2, 1.95, cloth(0xf4f1ea)).box(x, 0.4, 1.42, bw + 0.08, 0.15, 1.4, cloth(cover));
  g.box(x, 0.54, 0.86, bw + 0.08, 0.04, 0.3, cloth(0xf4f1ea));
  for (const p of kid ? [0] : [-0.4, 0.4]) g.box(x + p, 0.52, 0.38, 0.62, 0.13, 0.36, cloth(0xffffff));
  g.box(x + bw / 2 + 0.36, 0.03, 0.27, 0.45, 0.46, 0.38, wood(0x7a5230)).cyl(x + bw / 2 + 0.36, 0.49, 0.27, 0.05, 0.05, 0.2, dark, 8);
  g.cyl(x + bw / 2 + 0.36, 0.66, 0.27, 0.15, 0.09, 0.19, { color: 0xffe0b0, glow: 1.9, bend: F }, 12);
  picture(g, x, 1.45, 0.8, 0.55, 0xc98f7a, 0x44606a);
  const wx = w / 2 - 0.68;
  g.box(wx, 0.03, 0.34, 1.15, 2.15, 0.6, wood(kid ? 0xdedad0 : 0x8a6040)).box(wx, 0.1, 0.645, 0.012, 2.0, 0.01, dark);
  for (const p of [-0.07, 0.07]) g.box(wx + p, 1.0, 0.655, 0.02, 0.2, 0.02, steel);
  if (kid) {
    g.box(x + 1.9, 0.7, 0.42, 1.0, 0.04, 0.55, wood(0xe0d2b4)).box(x + 1.45, 0.03, 0.42, 0.04, 0.67, 0.5, white).box(x + 2.35, 0.03, 0.42, 0.04, 0.67, 0.5, white);
    chair(g, x + 1.9, 0.98, Math.PI, 0xc9553f);
    for (let i = 0; i < 7; i++) g.box(-0.3 + (i % 4) * 0.24, 0.045, 1.9 + (i % 3) * 0.17, 0.14, 0.14, 0.14, paint([0xd9493a, 0x3f7fc0, 0xe8b93a, 0x4a9a55][i % 4]!));
  } else g.box(0.3, 0.03, 2.3, 2.4, 0.02, 1.1, cloth(0x9a8f80));
  pendant(g, 0.2, 1.5, H, 0.5);
};

const office = (H: number): Room => (g, w) => {
  shell(g, w, 4.5, 0xb9c4bd, { color: 0x9a7048, layer: LAYER.wood }, H);
  g.box(-0.6, 0.72, 0.5, 1.7, 0.04, 0.75, wood(0x7a4f2c)).box(-1.35, 0.03, 0.5, 0.05, 0.69, 0.65, dark).box(-0.05, 0.03, 0.5, 0.4, 0.69, 0.65, wood(0x7a4f2c));
  g.box(-0.7, 0.87, 0.35, 0.75, 0.43, 0.035, dark).box(-0.7, 0.89, 0.37, 0.71, 0.39, 0.006, { color: 0x8fb8d8, glow: 1.1, bend: F });
  g.box(-0.7, 0.76, 0.35, 0.05, 0.12, 0.05, steel).box(-0.7, 0.76, 0.62, 0.44, 0.015, 0.14, dark);
  g.cyl(-0.7, 0.03, 1.25, 0.25, 0.25, 0.05, dark, 10).bar([-0.7, 0.05, 1.25], [-0.7, 0.45, 1.25], 0.03, steel);
  g.box(-0.7, 0.45, 1.25, 0.48, 0.08, 0.46, cloth(0x2f3b45)).box(-0.7, 0.55, 1.47, 0.44, 0.55, 0.06, cloth(0x2f3b45));
  bookcase(g, w / 2 - 1.3, 0.95, 2); bookcase(g, w / 2 - 0.42, 0.7, 4);
  plant(g, -w / 2 + 0.35, 0.45, 1.25);
  picture(g, -0.7, 1.55, 0.95, 0.6, 0xe2d6b8, 0xb0432f);
  pendant(g, 0.2, 1.5, H, 0.5);
};

const bath = (H: number, tile: number): Room => (g, w) => {
  g.box(0, 0, 0.01, w, H, 0.02, { color: tile, layer: LAYER.tiles }).box(0, 0, 2.25, w, 0.03, 4.5, { color: 0x9aa5a5, layer: LAYER.tiles, bend: F });
  g.box(-w / 2 + 0.42, 0.03, 0.95, 0.72, 0.52, 1.6, white).box(-w / 2 + 0.42, 0.5, 0.95, 0.56, 0.056, 1.42, paint(0xc4dfe4, 0.1));
  g.box(0.32, 0.55, 0.26, 0.6, 0.2, 0.44, white).box(0.32, 0.03, 0.24, 0.5, 0.52, 0.36, wood(0x8a6848)).bar([0.32, 0.75, 0.1], [0.32, 0.92, 0.2], 0.014, steel);
  g.box(0.32, 1.1, 0.035, 0.6, 0.75, 0.02, { color: 0xc8d8dc, rough: 0.05, metal: 1, bend: F }).box(0.32, 1.92, 0.07, 0.4, 0.06, 0.07, { ...lampGlow, glow: 2 });
  g.box(w / 2 - 0.26, 0.4, 0.14, 0.38, 0.42, 0.18, white).cyl(w / 2 - 0.26, 0.03, 0.45, 0.13, 0.19, 0.38, white, 12).cyl(w / 2 - 0.26, 0.41, 0.45, 0.2, 0.2, 0.04, white, 14);
};

function stairs(g: Geo, w: number, H: number) {
  g.box(0, 0, 0.01, w, H, 0.02, { color: 0xd9d4c8, layer: LAYER.plaster });
  const n = 9, rise = H / (2 * n), run = 0.2, s: Surface = { color: 0xb8b4ab, layer: LAYER.concrete, bend: 1 };
  for (let i = 0; i < n; i++) {
    g.box(-w / 2 + 0.28 + i * run, i * rise, 1.35, run, rise, 0.95, s);
    g.box(-w / 2 + 0.28 + (n - 1 - i) * run, (n + i) * rise - 0.05, 0.42, run, rise + 0.05, 0.8, s);
  }
  g.box(-w / 2 + 0.28 + n * run + 0.1, n * rise - 0.12, 0.9, 0.42, 0.12, 1.85, s);
  const rail: Surface = { color: 0x2c2f33, metal: 0.6, rough: 0.5 };
  g.bar([-w / 2 + 0.2, 0.95, 1.8], [-w / 2 + 0.2 + n * run, n * rise + 0.95, 1.8], 0.022, rail);
  for (let i = 0; i <= n; i += 2) g.bar([-w / 2 + 0.22 + i * run, i * rise, 1.8], [-w / 2 + 0.22 + i * run, i * rise + 0.95, 1.8], 0.012, rail);
  g.box(0, H - 0.06, 1.2, 0.3, 0.04, 0.3, { ...lampGlow, bend: 1 });
}

/** Four floor plans; every plan furnishes the front row and the row behind it. */
export function drawFloor(g: Geo, variant: number, H: number) {
  const left: Room[] = [
    living(0x4f6f78, 0xe7dcc6, 0xa8523c, H), bedroom(0x5f7a9a, 0xd5dde0, H), living(0x9a5238, 0xdfe3d6, 0x3f5a6a, H), office(H),
  ];
  const right: Room[] = [
    kitchen(0x51705f, 0xf0e8d8, H), kitchen(0xe4ded0, 0xe5d3b8, H), bedroom(0xd8a03c, 0xcfe0dc, H, true), bedroom(0xa04f4a, 0xe8ddcf, H),
  ];
  const wall: Surface = { color: 0xeee8dc, layer: LAYER.plaster };
  const inner = 4.35;
  for (const [row, z] of [[0, 1.08], [1, -5.62]] as const) {
    const v = (variant + row * 2) % 4;
    g.at(-4.62, 0, z, 0, () => left[v]!(g, inner));
    g.at(4.62, 0, z, 0, () => right[(v + row) % 4]!(g, inner));
    g.at(1.32, 0, z, 0, () => bath(H, [0xdcecea, 0xe8e4da, 0xcfdcea, 0xe9ddd0][v]!)(g, 2.0));
  }
  g.at(-1.05, 0, 1.08, 0, () => stairs(g, 2.45, H));
  for (const x of [-2.42, 0.24, 2.38]) g.box(x, 0, 3.35, 0.1, H, 4.6, wall).box(x, 0, -3.35, 0.1, H, 4.5, wall);
  g.box(0, 0, 1.02, 13.6, H, 0.1, wall).box(0, 0, -1.05, 13.6, H, 0.1, wall);
  g.box(0, 0, 0, 13.6, 0.03, 2, { color: 0x9a4038, layer: LAYER.plaster, bend: F });
  for (const x of [-4.4, 4.4]) g.box(x, 0.03, -0.98, 0.9, 2.1, 0.05, wood(0x5d3c24));
}
