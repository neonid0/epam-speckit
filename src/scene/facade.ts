import type { Geo, Surface } from './geo';
import { LAYER } from './textures';

export interface Style {
  wall: Surface;
  trim: Surface;
  frame: number;
  shutters?: number;
  balcony: 'iron' | 'stone' | 'none';
  shop: number;
  awning: number;
}

interface Opening { x: number; w: number; y: number; h: number; door?: boolean }

const paint = (color: number, rough = 0.55): Surface => ({ color, rough });
const iron: Surface = { color: 0x1b1e20, rough: 0.5, metal: 0.4 };

function wall(g: Geo, glass: Geo, width: number, H: number, t: number, openings: Opening[], s: Style, arched: boolean) {
  let x = -width / 2;
  for (const o of openings) {
    const left = o.x - o.w / 2, right = o.x + o.w / 2;
    g.box((x + left) / 2, 0, 0, left - x, H, t, s.wall);
    if (o.y > 0) g.box(o.x, 0, 0, o.w, o.y, t, s.wall);
    g.box(o.x, o.y + o.h, 0, o.w, H - o.y - o.h, t, s.wall);
    const f = paint(s.frame), z = -t * 0.15, b = 0.07;
    g.box(left + b / 2, o.y, z, b, o.h, 0.09, f).box(right - b / 2, o.y, z, b, o.h, 0.09, f);
    g.box(o.x, o.y, z, o.w, b, 0.09, f).box(o.x, o.y + o.h - b, z, o.w, b, 0.09, f);
    g.box(o.x, o.y, z, 0.06, o.h, 0.07, f).box(o.x, o.y + o.h * 0.68, z, o.w, 0.05, 0.07, f);
    glass.box(o.x, o.y + b, z, o.w - 2 * b, o.h - 2 * b, 0.02, paint(0xffffff));
    const front = t / 2 + 0.04;
    g.box(left - 0.08, o.y, front, 0.16, o.h, 0.08, s.trim).box(right + 0.08, o.y, front, 0.16, o.h, 0.08, s.trim);
    g.box(o.x, o.y + o.h, front + 0.02, o.w + 0.42, 0.2, 0.12, s.trim);
    if (arched) g.box(o.x, o.y + o.h + 0.18, front + 0.03, 0.24, 0.16, 0.16, s.trim);
    if (!o.door) g.box(o.x, o.y - 0.09, front + 0.06, o.w + 0.36, 0.09, 0.22, s.trim);
    for (const k of [-1, 1]) {
      g.box(o.x + k * (o.w / 2 - 0.2), o.y + b, z - 0.14, 0.3, o.h - 0.2, 0.05, { color: 0xeae2d2, layer: LAYER.plaster });
      if (s.shutters !== undefined && !o.door) {
        const sx = o.x + k * (o.w / 2 + 0.42);
        g.box(sx, o.y, front + 0.03, 0.5, o.h, 0.05, paint(s.shutters));
        for (let i = 1; i < 9; i++) g.box(sx, o.y + (o.h * i) / 9, front + 0.06, 0.42, 0.035, 0.03, paint(s.shutters));
      }
    }
    x = right;
  }
  g.box((x + width / 2) / 2, 0, 0, width / 2 - x, H, t, s.wall);
}

function balcony(g: Geo, x: number, w: number, z: number, s: Style) {
  const d = 1.05;
  g.box(x, -0.14, z + d / 2, w, 0.16, d, s.trim);
  for (const k of [-1, 1]) g.box(x + k * (w / 2 - 0.25), -0.5, z + 0.22, 0.16, 0.36, 0.42, s.trim);
  if (s.balcony === 'stone') {
    g.box(x, 0.9, z + d - 0.08, w, 0.1, 0.2, s.trim);
    for (let i = 0; i <= w / 0.24; i++) g.cyl(x - w / 2 + 0.08 + i * 0.235, 0.02, z + d - 0.08, 0.075, 0.05, 0.88, s.trim, 6);
    return;
  }
  const top = 1.0;
  g.box(x, top, z + d - 0.04, w, 0.04, 0.05, iron).box(x, 0.1, z + d - 0.04, w, 0.025, 0.03, iron);
  for (const k of [-1, 1]) g.box(x + k * (w / 2 - 0.02), top, z + d / 2, 0.04, 0.04, d, iron);
  for (let i = 0; i <= w / 0.12; i++) g.box(x - w / 2 + 0.02 + i * 0.12, 0.02, z + d - 0.04, 0.016, top, 0.016, iron);
  for (let i = 1; i < 8; i++) for (const k of [-1, 1]) g.box(x + k * (w / 2 - 0.02), 0.02, z + i * 0.13, 0.016, top, 0.016, iron);
  g.box(x - w * 0.22, 0.62, z + d + 0.08, w * 0.36, 0.2, 0.2, paint(0x8a4b2f, 0.9));
  for (let i = 0; i < 9; i++) g.ball(x - w * 0.38 + i * w * 0.04, 0.86 + (i % 3) * 0.03, z + d + 0.08, 0.09, paint(i % 3 ? 0x4d7a3a : [0xd84a5a, 0xe8c040, 0xe6e0f0][i % 9 / 3 | 0]!, 0.9), 1, 6);
}

export function drawFacade(g: Geo, glass: Geo, H: number, s: Style, levelKind: 0 | 1) {
  const t = 0.3;
  const bays = [-5.1, -1.7, 1.7, 5.1];
  const front: Opening[] = bays.map((x, i) => (i === 1 || i === 2) && s.balcony !== 'none' && levelKind === 1
    ? { x, w: 1.35, y: 0.06, h: 2.4, door: true } : { x, w: 1.35, y: 0.72, h: 1.75 });
  g.at(0, 0, 5.85, 0, () => {
    wall(g, glass, 14, H, t, front, s, true);
    g.box(0, H - 0.16, 0.2, 14.1, 0.16, 0.14, s.trim);
    if (s.balcony !== 'none' && levelKind === 1) for (const x of [-1.7, 1.7]) balcony(g, x, 2.3, t / 2, s);
    for (const x of [-6.75, 6.75]) for (let y = 0; y < 5; y++) g.box(x, y * 0.62 + 0.02, 0.18, y % 2 ? 0.42 : 0.62, 0.56, 0.08, s.trim);
  });
  g.at(0, 0, -5.85, Math.PI, () => wall(g, glass, 14, H, t, bays.map((x) => ({ x, w: 1.3, y: 0.8, h: 1.6 })), s, false));
  for (const k of [-1, 1]) g.at(k * 6.85, 0, 0, (k * Math.PI) / 2, () => wall(g, glass, 11.4, H, t, [-3.4, 0, 3.4].map((x) => ({ x, w: 1.1, y: 0.8, h: 1.6 })), s, false));
}

export function drawGroundFloor(g: Geo, glass: Geo, H: number, s: Style) {
  const stone: Surface = { color: 0xcfc6b4, layer: LAYER.stone };
  const shop: Style = { ...s, wall: stone, frame: s.shop, balcony: 'none' };
  delete shop.shutters;
  g.at(0, 0, 5.85, 0, () => {
    wall(g, glass, 14, H, 0.34, [{ x: -4.6, w: 3.3, y: 0.45, h: 2.05 }, { x: 0, w: 1.7, y: 0.03, h: 2.55, door: true }, { x: 4.6, w: 3.3, y: 0.45, h: 2.05 }], shop, false);
    g.box(0, H - 0.3, 0.26, 14.3, 0.3, 0.3, s.trim);
    for (const x of [-4.6, 4.6]) {
      g.box(x, 0, 0.2, 3.5, 0.42, 0.08, paint(s.shop)).box(x, 2.5, 0.24, 3.5, 0.3, 0.1, paint(s.shop));
      g.box(x, 2.58, 0.3, 1.9, 0.13, 0.02, { color: 0xf0ddb0, glow: 0.5 });
      const n = 11, w = 3.4;
      for (let i = 0; i < n; i++) {
        const a = x - w / 2 + (i * w) / n, b = a + w / n, c: Surface = { color: i % 2 ? 0xf1ebdc : s.awning, layer: LAYER.plaster };
        g.quad([a, 2.1, 1.5], [b, 2.1, 1.5], [b, 2.55, 0.25], [a, 2.55, 0.25], c).quad([a, 1.9, 1.5], [b, 1.9, 1.5], [b, 2.1, 1.5], [a, 2.1, 1.5], c);
      }
    }
    for (const k of [-1, 1]) g.box(k * 1.25, 1.75, 0.28, 0.16, 0.3, 0.16, { color: 0xffe3ae, glow: 1.8 });
  });
  g.at(0, 0, -5.85, Math.PI, () => wall(g, glass, 14, H, 0.34, [{ x: -4, w: 1.4, y: 0.9, h: 1.5 }, { x: 0, w: 1.1, y: 0.03, h: 2.2, door: true }, { x: 4, w: 1.4, y: 0.9, h: 1.5 }], shop, false));
  for (const k of [-1, 1]) g.at(k * 6.83, 0, 0, (k * Math.PI) / 2, () => wall(g, glass, 11.36, H, 0.34, [-3.2, 3.2].map((x) => ({ x, w: 1.8, y: 0.8, h: 1.6 })), shop, false));
}

export function drawLobby(g: Geo, H: number, s: Style) {
  const w: Surface = { color: 0xe9e0cf, layer: LAYER.plaster };
  g.box(0, 0, 0, 13.4, 0.03, 11.3, { color: 0xd8cfc0, layer: LAYER.tiles, bend: 0 }).box(0, 0, 0.95, 13.5, H, 0.12, w);
  for (const x of [-2.4, 2.4]) g.box(x, 0, 3.3, 0.12, H, 4.7, w);
  for (const x of [-0.65, 0.65]) g.box(x, 0.03, 1.04, 0.95, 2.1, 0.05, { color: 0xa9adb0, layer: LAYER.metal, metal: 0.9, bend: 0 }).box(x, 0.03, 1.075, 0.012, 2.1, 0.01, { ...iron, bend: 0 });
  for (const [x, c] of [[-4.6, 0x7a4a2a], [4.6, 0x3f5a50]] as const) {
    g.box(x, 0.03, 2.2, 2.9, 0.95, 0.6, { color: c, layer: LAYER.wood, bend: 0 }).box(x, 0.98, 2.2, 3.0, 0.05, 0.7, { color: 0xe8e0d0, rough: 0.3, bend: 0 });
    for (let k = 0; k < 3; k++) {
      g.box(x, 0.85 + k * 0.5, 1.16, 3.2, 0.04, 0.28, { color: c, layer: LAYER.wood, bend: 0 });
      for (let i = 0; i < 14; i++) g.cyl(x - 1.45 + i * 0.22, 0.89 + k * 0.5, 1.16, 0.05, 0.035, 0.2 + ((i * 7 + k) % 4) * 0.04, { color: [0x8a2f2a, 0x3f6b45, 0xd8b25a, 0x31506b, 0xe5e0d2][(i + k * 2) % 5]!, rough: 0.25, bend: 0 }, 7);
    }
    for (const dx of [-0.9, 0, 0.9]) g.ball(x + dx, H - 0.65, 2.3, 0.12, { color: 0xffdfa8, glow: 3 }, 1, 8).box(x + dx, H - 0.6, 2.3, 0.012, 0.6, 0.012, iron);
  }
  g.box(0, H - 0.05, 2.6, 0.9, 0.04, 0.9, { color: 0xffe6c0, glow: 2.4 });
  void s;
}

export function drawStructure(g: Geo, H: number, reinforced: boolean) {
  const concrete: Surface = { color: 0xb9b5ac, layer: LAYER.concrete };
  const c = reinforced ? 0.72 : 0.46;
  const t = 0.22;
  g.box(0, H - t, 0, 13.7, t, 11.7, concrete);
  for (const z of [-5.55, 1.05, 5.5]) g.box(0, H - t - 0.3, z, 13.7, 0.3, 0.32, concrete);
  for (const x of [-6.6, -2.38, 2.38, 6.6]) {
    g.box(x, H - t - 0.3, 0, 0.32, 0.3, 11.4, concrete);
    for (const z of [-5.55, 1.05, 5.5]) g.box(x, 0, z + (z === 1.05 ? 0.12 : 0), c, H - t, c, concrete);
  }
  if (!reinforced) return;
  for (const x of [-2.38, 2.38]) g.box(x, 0, -1.6, 0.4, H - t, 5.2, { color: 0x9d9a92, layer: LAYER.concrete });
  const steel: Surface = { color: 0xb5402c, rough: 0.45, metal: 0.35 };
  for (const z of [6.32, 1.62, -6.32]) for (const k of [-1, 1]) {
    const a = k * 6.35, b = k * 2.62;
    g.bar([a, 0.08, z], [b, H - 0.12, z], 0.11, steel, 8).bar([b, 0.08, z], [a, H - 0.12, z], 0.11, steel, 8);
    for (const [x, y] of [[a, 0.08], [b, 0.08], [a, H - 0.3], [b, H - 0.3]] as const) g.box(x, y - 0.05, z, 0.42, 0.42, 0.07, steel);
  }
}
