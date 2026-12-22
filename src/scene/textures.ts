import * as THREE from 'three/webgpu';
import { random } from '../sim/ground';

export const LAYER = {
  plain: 0, brick: 1, plaster: 2, wood: 3, concrete: 4, cobble: 5, asphalt: 6, roof: 7, grass: 8, tiles: 9, stone: 10, metal: 11,
} as const;
/** Metres covered by one repeat of each layer. */
export const TILE = [4, 1.92, 4, 2, 4, 2, 5, 2.4, 6, 1.2, 3.2, 2];
const N = 512;

const wrap = (v: number, n: number) => ((v % n) + n) % n;

function noise(seed: number, cells: number) {
  const r = random(seed);
  const grid = Float32Array.from({ length: cells * cells }, r);
  const at = (x: number, y: number) => grid[wrap(y, cells) * cells + wrap(x, cells)]!;
  return (u: number, v: number) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y);
    const fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy;
  };
}

function cellular(seed: number, cells: number) {
  const r = random(seed);
  const pts = Array.from({ length: cells * cells }, () => [r(), r(), r()] as const);
  return (u: number, v: number) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y);
    let a = 9, b = 9, id = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const p = pts[wrap(j + dj, cells) * cells + wrap(i + di, cells)]!;
      const d = Math.hypot(i + di + p[0] - x, j + dj + p[1] - y);
      if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d;
    }
    return { edge: b - a, id };
  };
}

type Texel = { h: number; c: [number, number, number]; r: number };

export function makeTextures(anisotropy: number) {
  const layers = TILE.length;
  const n8 = noise(1, 8), n32 = noise(2, 32), n128 = noise(3, 128), n4 = noise(4, 4), n256 = noise(5, 256);
  const cob = cellular(6, 12), stone = cellular(8, 4);
  const fbm = (u: number, v: number) => n8(u, v) * 0.45 + n32(u, v) * 0.35 + n128(u, v) * 0.2;
  const tileRandom = Array.from({ length: 1024 }, random(9));
  const pick = (a: number, b: number) => tileRandom[wrap(a * 37 + b * 101, 1024)]!;
  const grey = (v: number, r: number, h: number): Texel => ({ h, r, c: [v, v, v] });

  const shaders: ((u: number, v: number) => Texel)[] = [
    (u, v) => grey(0.97 + 0.03 * n8(u, v), 0.6, 0.5),
    (u, v) => {
      const row = Math.floor(v * 24), x = u * 8 + (row % 2) * 0.5, col = wrap(Math.floor(x), 8);
      const fx = x - Math.floor(x), fy = v * 24 - row;
      const e = Math.min(fx * 0.24, (1 - fx) * 0.24, fy * 0.08, (1 - fy) * 0.08);
      const inBrick = THREE.MathUtils.smoothstep(e, 0.003, 0.009);
      const t = 0.72 + 0.34 * pick(row, col) + 0.16 * (n128(u, v) - 0.5);
      const m = 0.82 + 0.15 * n128(u, v);
      const warm = 0.94 + 0.1 * pick(col, row + 7);
      return {
        h: inBrick * (0.8 + 0.2 * n128(u, v)), r: 0.88,
        c: [t * inBrick + m * (1 - inBrick), t * warm * inBrick + m * (1 - inBrick), t * warm * 0.98 * inBrick + m * (1 - inBrick)],
      };
    },
    (u, v) => { const f = fbm(u, v), stain = n4(u, v) * 0.6 + n8(v, u) * 0.4; return grey(0.86 + 0.1 * f + 0.1 * (stain - 0.5), 0.9, 0.5 + 0.2 * n128(u, v) + 0.15 * n256(u, v)); },
    (u, v) => {
      const p = Math.floor(v * 14), shift = pick(p, 3), seg = Math.floor(u * 2 + shift * 2);
      const fy = v * 14 - p, fx = u * 2 + shift * 2 - seg;
      const gap = Math.min(fy, 1 - fy) < 0.03 || Math.min(fx, 1 - fx) < 0.004;
      const grain = n8(u * 2 + shift, v * 16) * 0.5 + n32(u, v * 6 + shift) * 0.5;
      return grey(gap ? 0.35 : 0.74 + 0.22 * pick(p, wrap(seg, 2)) + 0.14 * (grain - 0.5), 0.5, gap ? 0 : 0.8);
    },
    (u, v) => { const f = fbm(u, v), pit = n256(u, v) > 0.93 ? 0.12 : 0; return grey(0.8 + 0.22 * f - pit, 0.88, 0.6 + 0.1 * f - pit * 3); },
    (u, v) => {
      const { edge, id } = cob(u, v), s = THREE.MathUtils.smoothstep(edge, 0.05, 0.28);
      return grey((0.5 + 0.5 * s) * (0.72 + 0.32 * id) + 0.08 * (n128(u, v) - 0.5), 0.75 - 0.15 * s, s * (0.8 + 0.2 * id));
    },
    (u, v) => { const g = n256(u, v), f = fbm(u, v); return grey(0.72 + 0.3 * g * 0.6 + 0.18 * (f - 0.5), 0.92, g); },
    (u, v) => {
      const row = Math.floor(v * 10), x = u * 10 + (row % 2) * 0.5, col = wrap(Math.floor(x), 10), fx = x - Math.floor(x), fy = v * 10 - row;
      const arc = Math.sin(fx * Math.PI);
      return grey((0.62 + 0.4 * pick(row, col)) * (0.7 + 0.3 * Math.min(1, fy * 4)), 0.8, arc * 0.5 + (1 - fy) * 0.5);
    },
    (u, v) => { const g = n128(u, v), f = fbm(u, v); return { h: g, r: 1, c: [0.7 + 0.4 * f, 0.8 + 0.3 * g, 0.6 + 0.3 * f] }; },
    (u, v) => { const fx = wrap(u * 6, 1), fy = wrap(v * 6, 1), g = Math.min(fx, 1 - fx, fy, 1 - fy) < 0.025; return grey(g ? 0.7 : 0.97, g ? 0.8 : 0.22, g ? 0 : 1); },
    (u, v) => {
      const row = Math.floor(v * 8), x = u * 4 + (row % 2) * 0.5, col = wrap(Math.floor(x), 4), fx = x - Math.floor(x), fy = v * 8 - row;
      const e = Math.min(fx * 0.8, (1 - fx) * 0.8, fy * 0.4, (1 - fy) * 0.4), s = THREE.MathUtils.smoothstep(e, 0.008, 0.03);
      return grey((0.55 + 0.45 * s) * (0.75 + 0.25 * pick(row, col)) + 0.2 * (fbm(u, v) - 0.5) - 0.12 * (1 - Math.min(1, stone(u, v).edge * 6)), 0.9, s * 0.8 + 0.2 * n32(u, v));
    },
    (u, v) => grey(0.9 + 0.1 * n8(u * 1, v * 8), 0.38, 0.5),
  ];

  const color = new Uint8Array(N * N * 4 * layers);
  const normal = new Uint8Array(N * N * 4 * layers);
  const strength = [0, 2.2, 1.2, 0.7, 1.2, 4, 1.6, 3, 2, 0.8, 3, 0.1];
  const b = (x: number) => Math.max(0, Math.min(255, Math.round(x * 255)));
  shaders.forEach((shade, l) => {
    const h = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = shade((x + 0.5) / N, (y + 0.5) / N), o = (l * N * N + y * N + x) * 4;
      h[y * N + x] = t.h;
      color.set([b(t.c[0]), b(t.c[1]), b(t.c[2]), 255], o);
      normal[o + 2] = b(t.r);
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = (l * N * N + y * N + x) * 4;
      const dx = (h[y * N + wrap(x + 1, N)]! - h[y * N + wrap(x - 1, N)]!) * strength[l]!;
      const dy = (h[wrap(y + 1, N) * N + x]! - h[wrap(y - 1, N) * N + x]!) * strength[l]!;
      const k = 1 / Math.hypot(dx, dy, 1);
      normal[o] = b(0.5 - dx * k * 0.5);
      normal[o + 1] = b(0.5 - dy * k * 0.5);
      normal[o + 3] = 255;
    }
  });
  const make = (data: Uint8Array<ArrayBuffer>) => {
    const t = new THREE.DataArrayTexture(data, N, N, layers);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    return t;
  };

  const crackCells = [cellular(21, 5), cellular(22, 13)];
  const crack = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N + (n8(x / N, y / N) - 0.5) * 0.12, v = y / N + (n8(y / N, x / N) - 0.5) * 0.12;
    crack.set([b(crackCells[0]!(u, v).edge * 2), b(crackCells[1]!(u, v).edge * 2), b(n4(x / N, y / N)), 255], (y * N + x) * 4);
  }
  const cracks = new THREE.DataTexture(crack, N, N);
  cracks.wrapS = cracks.wrapT = THREE.RepeatWrapping;
  cracks.magFilter = THREE.LinearFilter;
  cracks.minFilter = THREE.LinearMipmapLinearFilter;
  cracks.generateMipmaps = true;
  cracks.needsUpdate = true;

  return { color: make(color), normal: make(normal), cracks };
}

export function leafTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const r = random(5);
  for (let i = 0; i < 330; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 110, s = 6 + r() * 7;
    g.save();
    g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    g.rotate(r() * 6.28);
    const l = 120 + r() * 110;
    g.fillStyle = `rgb(${l * 0.95},${l},${l * 0.8})`;
    g.beginPath();
    g.ellipse(0, 0, s, s * 0.5, 0, 0, 6.3);
    g.fill();
    g.strokeStyle = 'rgba(40,50,20,.35)';
    g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
