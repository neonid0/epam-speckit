import * as THREE from 'three/webgpu';
import { STOREY, type Response, type SystemId } from '../sim/building';
import { limitsFor } from '../sim/building';
import { random } from '../sim/ground';
import { drawFacade, drawGroundFloor, drawLobby, drawStructure, type Style } from './facade';
import { Geo, type Surface } from './geo';
import { LEVELS, buildingMaterial, cityMaterial, state } from './materials';
import { CUT_X, CUT_Z, blockAt, panelAt } from './pieces';
import { drawFloor } from './rooms';
import { LAYER } from './textures';

export type ViewMode = 'facade' | 'section' | 'frame';
export const SPACING = 26;
export const ORDER: SystemId[] = ['conventional', 'reinforced', 'isolated', 'damped'];
export const buildingX = (i: number) => (i - 1.5) * SPACING;
const PODIUM = 1.75;
const MAX = 40;
const BLOCKS = { of: blockAt, x: CUT_X, z: CUT_Z };
const PANELS = { of: panelAt, x: CUT_X, z: [0] };

const STYLES: Record<SystemId, Style> = {
  conventional: { wall: { color: 0xe2b877, layer: LAYER.plaster }, trim: { color: 0xf2e9d6, layer: LAYER.plaster }, frame: 0xf4f0e6, shutters: 0x47695a, balcony: 'iron', shop: 0x274a3f, awning: 0x2f6a55 },
  reinforced: { wall: { color: 0xa9503a, layer: LAYER.brick }, trim: { color: 0xe6dcc6, layer: LAYER.stone }, frame: 0xf1ede2, balcony: 'none', shop: 0x32343a, awning: 0xa03a2e },
  isolated: { wall: { color: 0xe9e0cc, layer: LAYER.stone }, trim: { color: 0xf6f1e6, layer: LAYER.plaster }, frame: 0x3a464c, balcony: 'stone', shop: 0x2b3f5c, awning: 0x31567f },
  damped: { wall: { color: 0xc98d78, layer: LAYER.plaster }, trim: { color: 0xf3e8d9, layer: LAYER.plaster }, frame: 0xf6f2ea, shutters: 0x3f5a72, balcony: 'iron', shop: 0x5a2f36, awning: 0xc08a35 },
};

const steel: Surface = { color: 0x5a646c, layer: LAYER.metal, metal: 0.7, rough: 1, bend: 0 };
const brass: Surface = { color: 0xd8a640, metal: 1, rough: 0.24, bend: 0 };
const rubber: Surface = { color: 0x24272a, rough: 0.6, bend: 0 };

function parapet(g: Geo, s: Style) {
  const t = { ...s.trim, bend: 0 };
  g.box(0, 0, 0, 13.6, 0.12, 11.6, { color: 0x8d8b86, layer: LAYER.concrete, bend: 0 });
  for (const z of [-6.05, 6.05]) g.box(0, -0.22, z, 14.8, 0.34, 0.75, t).box(0, 0.12, z * 0.985, 14.2, 0.85, 0.26, t);
  for (const x of [-7.05, 7.05]) g.box(x, -0.22, 0, 0.75, 0.34, 12.4, t).box(x * 0.985, 0.12, 0, 0.26, 0.85, 12, t);
  for (let i = 0; i < 24; i++) g.box(-6.9 + i * 0.6, -0.42, 6.14, 0.18, 0.2, 0.42, t);
}

function mansard(g: Geo, glass: Geo, s: Style) {
  const h = 3.4, inset = 1.7, slate: Surface = { color: 0x4d5a68, layer: LAYER.roof, bend: 0 };
  const a = [-6.8, 0.15, 5.8], b = [6.8, 0.15, 5.8], c = [6.8, 0.15, -5.8], d = [-6.8, 0.15, -5.8];
  const up = (p: number[]) => [p[0]! - Math.sign(p[0]!) * inset, h, p[2]! - Math.sign(p[2]!) * inset];
  for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) g.quad(p, q, up(q), up(p), slate);
  g.quad(up(a), up(b), up(c), up(d), { color: 0x6d7478, layer: LAYER.metal, metal: 0.4, bend: 0 });
  for (const x of [-4.3, 0, 4.3]) {
    g.box(x, 0.5, 4.75, 1.5, 2.0, 1.5, { ...s.trim, bend: 0 }).box(x, 2.5, 4.75, 1.8, 0.16, 1.75, { ...slate, layer: LAYER.metal });
    g.box(x, 0.8, 5.51, 1.0, 1.45, 0.04, { color: s.frame, bend: 0 });
    glass.box(x, 0.9, 5.54, 0.84, 1.25, 0.02, { color: 0xffffff, bend: 0 });
  }
  for (const [x, z] of [[-3.6, -2], [3.4, 1.2]] as const) {
    g.box(x, h - 0.2, z, 1.5, 1.7, 0.8, { color: 0xa5563f, layer: LAYER.brick, bend: 0 }).box(x, h + 1.5, z, 1.7, 0.14, 1, { ...s.trim, bend: 0 });
    for (const k of [-0.45, 0, 0.45]) g.cyl(x + k, h + 1.64, z, 0.14, 0.11, 0.45, { color: 0xb5653f, bend: 0 }, 8);
  }
}

function terrace(g: Geo) {
  g.box(0, 0.12, 0, 11.5, 0.05, 9, { color: 0xb08256, layer: LAYER.wood, bend: 0 });
  g.box(-3, 0.12, -2.6, 4, 2.7, 3.2, { color: 0xe0d6c3, layer: LAYER.plaster, bend: 0 }).box(-3, 2.82, -2.6, 4.5, 0.16, 3.7, { color: 0x4a4f52, bend: 0 });
  for (const [x, z, w, d] of [[0, 4.6, 10.5, 0.8], [5.4, 0, 0.8, 7.5]] as const) {
    g.box(x, 0.12, z, w, 0.55, d, { color: 0x6b5138, layer: LAYER.wood, bend: 0 });
    const n = Math.round(Math.max(w, d) / 0.45);
    for (let i = 0; i < n; i++) {
      const p = (i + 0.5) / n - 0.5;
      g.ball(x + (w > d ? p * w : (i % 2) * 0.2 - 0.1), 0.9 + (i % 3) * 0.1, z + (w > d ? (i % 2) * 0.2 - 0.1 : p * d), 0.36, { color: [0x4b7038, 0x5d8344, 0x3f6334][i % 3]!, layer: LAYER.grass, bend: 0 }, 0.9, 7);
    }
  }
  for (let i = 0; i < 6; i++) g.box(1.6, 2.6, -2.9 + i * 0.9, 5, 0.1, 0.12, { color: 0x9b6d42, layer: LAYER.wood, bend: 0 });
  for (const x of [-0.6, 3.8]) for (const z of [-3, 1.7]) g.box(x, 0.12, z, 0.14, 2.5, 0.14, { color: 0x9b6d42, layer: LAYER.wood, bend: 0 });
}

function damperRoom(g: Geo) {
  g.box(0, 0.12, 0, 12.4, 0.2, 7.4, { color: 0x777a7a, layer: LAYER.concrete, bend: 0 });
  for (const x of [-6, 6]) for (const z of [-3.5, 3.5]) g.box(x, 0.12, z, 0.34, 7.3, 0.34, steel);
  for (const z of [-3.5, 3.5]) g.box(0, 7.1, z, 12.4, 0.42, 0.42, steel);
  for (const x of [-6, 0, 6]) g.box(x, 7.1, 0, 0.42, 0.42, 7.4, steel);
  g.box(0, 7.5, 0, 13.2, 0.16, 8.2, { color: 0x495157, layer: LAYER.metal, metal: 0.6, bend: 0 });
  for (const k of [-1, 1]) g.bar([k * 6, 0.3, -3.5], [k * 6, 7, 3.5], 0.08, steel).bar([k * 6, 7, -3.5], [k * 6, 0.3, 3.5], 0.08, steel);
  g.bar([-6, 0.3, -3.5], [0, 7, -3.5], 0.08, steel).bar([6, 0.3, -3.5], [0, 7, -3.5], 0.08, steel);
  for (const k of [-1, 1]) g.box(k * 5.75, 1.6, 0, 0.3, 0.9, 1.2, steel);
}

function withLevels(source: THREE.BufferGeometry, levels: number[]) {
  const g = new THREE.InstancedBufferGeometry();
  for (const name of Object.keys(source.attributes)) g.setAttribute(name, source.attributes[name]!);
  g.setIndex(source.index);
  const data = new Float32Array(MAX + 1);
  levels.forEach((l, i) => (data[i] = l));
  g.setAttribute('level', new THREE.InstancedBufferAttribute(data, 1));
  g.instanceCount = levels.length;
  return g;
}

export class Building {
  readonly group = new THREE.Group();
  readonly base: number;
  floors = 0;
  private instanced: { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; levels(n: number): number[] }[] = [];
  private outer: THREE.Object3D[] = [];
  private inner: THREE.Object3D[] = [];
  private pucks: THREE.Object3D[] = [];
  private ball?: THREE.Mesh;
  private links: THREE.Mesh[] = [];
  private hanging = new THREE.Group();
  private pistons: THREE.Mesh[] = [];
  private damage = new Float32Array(LEVELS);
  topShift = 0;
  strokeClamped = false;

  constructor(readonly id: SystemId, readonly row: number, plans: THREE.BufferGeometry[], shared: THREE.MeshStandardNodeMaterial) {
    const style = STYLES[id], H = STOREY;
    this.base = id === 'isolated' ? PODIUM : 0.15;
    this.group.position.set(buildingX(row), this.base, 0);
    const solid = buildingMaterial({ row, storey: H }), frame = buildingMaterial({ row, storey: H, structure: true });
    const pane = buildingMaterial({ row, storey: H, glass: true });
    const whole = buildingMaterial({ row, storey: H, cut: false });
    const add = (source: Geo | THREE.BufferGeometry, material: THREE.Material, levels: (n: number) => number[], list?: THREE.Object3D[]) => {
      const mesh = new THREE.Mesh(withLevels(source instanceof Geo ? source.build() : source, []), material);
      mesh.frustumCulled = false;
      mesh.castShadow = material !== pane;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.instanced.push({ mesh, levels });
      list?.push(mesh);
      return mesh;
    };
    const all = (n: number) => Array.from({ length: n }, (_, i) => i);
    const upper = (n: number) => all(n).slice(1);
    const top = (n: number) => [n];

    const structure = new Geo(BLOCKS);
    drawStructure(structure, H, id === 'reinforced');
    add(structure, frame, all);

    for (const kind of style.balcony === 'none' ? [0] as const : [0, 1] as const) {
      const walls = new Geo(PANELS), glass = new Geo(PANELS);
      drawFacade(walls, glass, H, style, kind);
      const pick = (n: number) => upper(n).filter((l) => style.balcony === 'none' || (kind === 1) === (l % 2 === 1));
      add(walls, solid, pick, this.outer);
      add(glass, pane, pick, this.outer);
    }
    const ground = new Geo(PANELS), groundGlass = new Geo(PANELS), lobby = new Geo(BLOCKS);
    drawGroundFloor(ground, groundGlass, H, style);
    drawLobby(lobby, H, style);
    add(ground, solid, () => [0], this.outer);
    add(groundGlass, pane, () => [0], this.outer);
    add(lobby, solid, () => [0], this.inner);

    const r = random(40 + row), order = Array.from({ length: MAX }, () => Math.floor(r() * 4));
    for (let i = 1; i < MAX; i++) if (order[i] === order[i - 1]) order[i] = (order[i]! + 1) % 4;
    plans.forEach((plan, v) => add(plan, solid, (n) => upper(n).filter((l) => order[l] === v), this.inner));

    const roof = new Geo(BLOCKS), roofGlass = new Geo(BLOCKS);
    parapet(roof, style);
    if (id === 'conventional' || id === 'reinforced') mansard(roof, roofGlass, style);
    if (id === 'isolated') terrace(roof);
    if (id === 'damped') damperRoom(roof);
    add(roof, whole, top);
    if (!roofGlass.empty) add(roofGlass, pane, top, this.outer);

    if (id === 'isolated') this.addIsolation(add, whole, shared);
    if (id === 'damped') this.addDamper(shared);
    if (id !== 'isolated') {
      const foot = new Geo().box(0, -0.6, 0, 14.6, 0.6, 12.6, { color: 0xb5ada0, layer: LAYER.stone });
      const mesh = new THREE.Mesh(foot.build(), shared);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  private addIsolation(add: (g: Geo, m: THREE.Material, l: (n: number) => number[]) => THREE.Mesh, material: THREE.Material, shared: THREE.Material) {
    const platform = new Geo(), fixed = new Geo();
    const slab: Surface = { color: 0xc9c5bc, layer: LAYER.concrete, bend: 0 };
    platform.box(0, -0.62, 0, 15.2, 0.62, 13.2, slab);
    platform.box(0, -0.5, 6.62, 15.22, 0.3, 0.03, { color: 0xe0b52c, bend: 0 });
    const ground = -this.base + 0.05;
    fixed.box(0, ground - 0.1, 0, 19.5, 0.22, 14.6, { color: 0xa9a59c, layer: LAYER.concrete });
    const puck = new Geo().cyl(0, -0.92, 0, 0.36, 0.36, 0.13, steel, 20).cyl(0, -0.95, 0, 0.4, 0.4, 0.04, rubber, 20).build();
    for (const x of [-6.2, -2.38, 2.38, 6.2]) for (const z of [-5.4, 0.9, 5.4]) {
      platform.cyl(x, -0.79, z, 0.95, 0.95, 0.17, { ...steel, color: 0x8fa0ac }, 28);
      fixed.box(x, ground + 0.1, z, 1.9, 0.42, 1.9, { color: 0x9c988f, layer: LAYER.concrete });
      fixed.cyl(x, ground + 0.52, z, 0.95, 0.95, 0.17, { ...steel, color: 0x8fa0ac }, 28);
      const m = new THREE.Mesh(puck, shared);
      m.position.set(x, 0.02, z);
      m.castShadow = true;
      this.group.add(m);
      this.pucks.push(m);
    }
    for (let i = 0; i < 5; i++) fixed.box(0, ground, 7.15 + i * 0.26, 2.6, 1.5 - i * 0.3, 0.26, { color: 0xcac3b5, layer: LAYER.stone });
    const base = new THREE.Mesh(fixed.build(), shared);
    base.castShadow = base.receiveShadow = true;
    this.group.add(base);
    add(platform, material, () => [0]);
  }

  private addDamper(shared: THREE.Material) {
    const ball = new Geo().ball(0, 0, 0, 1, brass, 1, 40);
    for (let i = -3; i <= 3; i++) {
      const y = i * 0.25, r = Math.sqrt(1 - y * y) + 0.015;
      ball.cyl(0, y - 0.02, 0, r, r, 0.04, { ...brass, color: 0x9a7020 }, 40);
    }
    this.ball = new THREE.Mesh(ball.build(), shared);
    this.ball.castShadow = true;
    this.hanging.add(this.ball);
    this.hanging.matrixAutoUpdate = false;
    this.group.add(this.hanging);
    const rope = new Geo().cyl(0, 0, 0, 0.045, 0.045, 1, { color: 0x30353a, metal: 0.8, rough: 0.4 }, 8).build();
    const rod = new Geo().cyl(0, 0, 0, 0.13, 0.13, 1, { color: 0xc8402e, rough: 0.35, metal: 0.3 }, 12).build();
    for (let i = 0; i < 4; i++) this.links.push(new THREE.Mesh(rope, shared));
    for (let i = 0; i < 2; i++) this.pistons.push(new THREE.Mesh(rod, shared));
    for (const m of [...this.links, ...this.pistons]) { m.castShadow = true; this.hanging.add(m); }
  }

  /** Carries the hanging mass along when the roof falls. */
  setRoofPose(m: THREE.Matrix4 | null) {
    if (m) this.hanging.matrix.copy(m); else this.hanging.matrix.identity();
    this.hanging.matrixWorldNeedsUpdate = true;
  }

  setFloors(n: number) {
    this.floors = n;
    for (const { mesh, levels } of this.instanced) {
      const list = levels(n), attribute = mesh.geometry.attributes.level as THREE.InstancedBufferAttribute;
      list.forEach((l, i) => attribute.setX(i, l));
      attribute.needsUpdate = true;
      mesh.geometry.instanceCount = list.length;
      mesh.visible = list.length > 0;
    }
  }

  setMode(mode: ViewMode) {
    for (const m of this.outer) m.visible = mode !== 'frame' && (m as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.instanceCount > 0;
    for (const m of this.inner) m.visible = mode !== 'frame';
  }

  get height() { return this.base + this.floors * STOREY; }

  update(r: Response, position: number, scale: number, damperMass: number) {
    const n = r.floors, s = Math.min(r.steps - 1, Math.floor(position)), e = Math.min(r.steps - 1, s + 1), f = position - s;
    const read = (a: Float32Array, stride: number, i: number) => a[s * stride + i]! * (1 - f) + a[e * stride + i]! * f;
    const out = state.data.image.data as Float32Array, limits = limitsFor(this.id);
    for (let i = 0; i < LEVELS; i++) {
      const o = (this.row * LEVELS + i) * 4, l = Math.min(i, n);
      out[o] = read(r.disp, n + 1, l) * scale;
      out[o + 1] = i > 0 && i <= n ? Math.min(1, Math.max(0, (this.damage[i]! - limits[0] * 0.45) / (limits[2] - limits[0] * 0.45))) : 0;
      out[o + 2] = i > 0 && i <= n ? Math.min(1, Math.abs(read(r.demand, n, i - 1))) : 0;
    }
    const base = read(r.disp, n + 1, 0) * scale;
    this.topShift = read(r.disp, n + 1, n) * scale;
    for (const p of this.pucks) p.position.x = p.userData.x === undefined ? (p.userData.x = p.position.x) : p.userData.x + base / 2;
    if (this.ball) {
      const stroke = read(r.damper, 1, 0) * scale, radius = 0.95 + 9 * damperMass, limit = 5.2 - radius;
      const shown = Math.max(-limit, Math.min(limit, stroke));
      this.strokeClamped = r.peakStroke * scale > limit;
      const top = n * STOREY, y = top + 2.1, x = this.topShift + shown;
      this.ball.position.set(x, y, 0);
      this.ball.scale.setScalar(radius);
      this.links.forEach((m, i) => {
        const a = (i & 1 ? 1 : -1) * 0.75, b = (i & 2 ? 1 : -1) * 0.75;
        span(m, new THREE.Vector3(x + a * radius, y + radius * 0.2, b * radius), new THREE.Vector3(this.topShift + a * radius, top + 7.1, b * radius));
      });
      this.pistons.forEach((m, i) => {
        const k = i ? 1 : -1;
        span(m, new THREE.Vector3(x + k * radius * 0.95, y, 0), new THREE.Vector3(this.topShift + k * 5.7, top + 2.05, 0));
      });
    }
  }

  /** Peak storey drift reached up to the given step, used for cracks. */
  setDamage(r: Response, step: number) {
    this.damage.fill(0);
    for (let i = 0; i < r.floors; i++) {
      let peak = 0;
      for (let s = 0; s <= step; s += 2) peak = Math.max(peak, Math.abs(r.drift[s * r.floors + i]!));
      this.damage[i + 1] = peak;
    }
  }

  growDamage(r: Response, step: number) {
    for (let i = 0; i < r.floors; i++) this.damage[i + 1] = Math.max(this.damage[i + 1]!, Math.abs(r.drift[step * r.floors + i]!));
  }
}

const UP = new THREE.Vector3(0, 1, 0);
function span(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a);
  m.position.copy(a);
  m.scale.set(1, d.length(), 1);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
}

export function createBuildings() {
  const plans = [0, 1, 2, 3].map((v) => { const g = new Geo(BLOCKS); drawFloor(g, v, STOREY - 0.22); return g.build(); });
  const shared = cityMaterial();
  return ORDER.map((id, i) => new Building(id, i, plans, shared));
}
