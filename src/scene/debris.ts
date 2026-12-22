import * as THREE from 'three/webgpu';
import { attribute, mx_noise_float, smoothstep, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { limitsFor, type Response } from '../sim/building';
import { random } from '../sim/ground';
import { buildingX, type Building } from './buildings';
import { crushable } from './city';
import { Geo } from './geo';
import { LEVELS, state } from './materials';
import { FRAME_STEPS, GRID, H, PIECES, pieceBox, type Bake, type BakeRequest, type Hit } from './pieces';
import { LAYER } from './textures';

interface Puff { t: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; life: number; water: boolean; seed: number }
interface Rock { t: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; spin: number }
const MAX_PUFFS = 900, MAX_ROCKS = 1400;

/** Plays back the baked rigid-body falls, and adds dust, splashes and small rubble around them. */
export class Debris {
  private workers: Worker[];
  private bakes: (Bake | null)[] = [null, null, null, null];
  private shifts: Float32Array[] = [];
  private key = 0;
  private pending = 0;
  private puffs: Puff[][] = [[], [], [], []];
  private rocks: Rock[][] = [[], [], [], []];
  private sprite: THREE.Mesh<THREE.InstancedBufferGeometry>;
  private rock: THREE.InstancedMesh;
  private place = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 4), 4);
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 3), 3);
  private m = new THREE.Matrix4();
  private targets = crushable.flatMap((mesh) => Array.from({ length: mesh.count }, (_, i) => {
    const rest = new THREE.Matrix4();
    mesh.getMatrixAt(i, rest);
    return { mesh, i, rest, x: rest.elements[12]!, z: rest.elements[14]!, hit: [Infinity, Infinity, Infinity, Infinity], shown: 0 };
  }));
  /** Step of the first detached piece, for the people who run away. */
  firstStep = Infinity;

  constructor(scene: THREE.Scene, material: THREE.Material) {
    this.workers = [0, 1, 2, 3].map(() => {
      const w = new Worker(new URL('./collapse.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Bake>) => this.receive(e.data);
      w.onerror = (e) => console.error('collapse worker', e.message);
      return w;
    });
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.setIndex(quad.index);
    g.setAttribute('position', quad.attributes.position!);
    g.setAttribute('normal', quad.attributes.normal!);
    g.setAttribute('uv', quad.attributes.uv!);
    g.setAttribute('place', this.place);
    g.setAttribute('look', this.look);
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
    const at = (attribute as any)('place', 'vec4'), look = varying((attribute as any)('look', 'vec3')) as any;
    const dust = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    dust.positionNode = at.xyz;
    dust.scaleNode = vec2(at.w, at.w) as never;
    const p = uv().sub(0.5), n = mx_noise_float(vec3(uv().mul(3.2), look.y)).mul(0.55).add(mx_noise_float(vec3(uv().mul(8), look.y.add(9))).mul(0.25));
    const body = smoothstep(0.5, 0.08, p.length().add(n.mul(0.24)));
    const lightSide = smoothstep(-0.5, 0.45, p.y.sub(p.x.mul(0.6)).add(n.mul(0.3)));
    dust.colorNode = vec4(look.z.greaterThan(0.5).select(vec3(0.8, 0.88, 0.92), vec3(0.62, 0.55, 0.47)).mul(lightSide.mul(0.75).add(0.5)), body.mul(look.x)) as never;
    this.sprite = new THREE.Mesh(g, dust);
    this.sprite.frustumCulled = false;
    this.sprite.renderOrder = 5;
    scene.add(this.sprite);
    const stone = new Geo().add(new THREE.DodecahedronGeometry(0.5).scale(1.2, 0.7, 0.9), { color: 0xb5a899, layer: LAYER.concrete });
    this.rock = new THREE.InstancedMesh(stone.build(), material, MAX_ROCKS);
    this.rock.castShadow = this.rock.receiveShadow = true;
    this.rock.frustumCulled = false;
    scene.add(this.rock);
  }

  get busy() { return this.pending > 0; }

  request(responses: Response[], buildings: Building[], scale: number) {
    this.key++;
    this.pending = responses.length;
    this.firstStep = Infinity;
    responses.forEach((r, row) => {
      this.bakes[row] = null;
      for (const c of this.targets) c.hit[row] = Infinity;
      this.puffs[row] = [];
      this.rocks[row] = [];
      const n = r.floors, shift = new Float32Array(r.steps * (n + 2)), torn = new Int32Array(n * 12).fill(-1), rnd = random(60 + row);
      for (let s = 0; s < r.steps; s++) for (let l = 0; l < n + 2; l++) shift[s * (n + 2) + l] = r.disp[s * (n + 1) + Math.min(l, n)]! * scale;
      const [light, , heavy] = limitsFor(r.id);
      for (let l = 1; l < n; l++) for (let p = 0; p < 12; p++) {
        const limit = light * 0.65 + (heavy - light * 0.65) * Math.pow(rnd(), 0.8);
        for (let s = 0; s < r.steps; s++) if (Math.abs(r.drift[s * n + l]!) > limit) { torn[l * 12 + p] = s; break; }
      }
      this.shifts[row] = shift.slice();
      const message: BakeRequest = { key: this.key, row, x: buildingX(row), base: buildings[row]!.base, floors: n, dt: r.dt, steps: r.steps, shift, torn, collapse: r.collapse };
      this.workers[row]!.postMessage(message, [shift.buffer, torn.buffer]);
    });
  }

  private receive(b: Bake) {
    if (b.key !== this.key) return;
    this.pending--;
    this.bakes[b.row] = b;
    this.firstStep = Math.min(this.firstStep, b.frames ? b.first : Infinity);
    for (const h of b.hits) if (!h.water) for (const c of this.targets) if ((c.x - h.x) ** 2 + (c.z - h.z) ** 2 < 6.5) c.hit[b.row] = Math.min(c.hit[b.row]!, h.t);
    const rnd = random(500 + b.row), puffs = this.puffs[b.row]!, rocks = this.rocks[b.row]!;
    const thin = <T>(list: T[], max: number) => (list.length <= max ? list : list.filter((_, i) => Math.floor((i * max) / list.length) !== Math.floor(((i - 1) * max) / list.length)));
    for (const h of thin<Hit>(b.hits, 170)) {
      for (let i = 0; i < 2; i++) puffs.push(h.water
        ? { t: h.t, x: h.x + (rnd() - 0.5) * 3, y: h.y + 0.5, z: h.z + (rnd() - 0.5) * 3, vx: (rnd() - 0.5) * 3, vy: 5 + rnd() * 8 * h.size, vz: (rnd() - 0.5) * 3, size: 1.6 + 3 * h.size, life: 1.9, water: true, seed: rnd() * 50 }
        : { t: h.t, x: h.x, y: h.y + 1, z: h.z, vx: (rnd() - 0.5) * 9, vy: 1 + rnd() * 2.2, vz: (rnd() - 0.4) * 9, size: 2.4 + 4 * h.size, life: 6 + rnd() * 7, water: false, seed: rnd() * 50 });
      if (!h.water) for (let i = 0; i < 2; i++) rocks.push({ t: h.t, x: h.x, y: h.y + 0.6, z: h.z, vx: (rnd() - 0.5) * 9, vy: 2 + rnd() * 5, vz: (rnd() - 0.5) * 9, size: 0.2 + rnd() * rnd() * 0.9, spin: rnd() * 9 });
    }
    const loose: number[] = [];
    b.released.forEach((s, i) => { if (s >= 0) loose.push(i); });
    for (const i of thin(loose, 110)) {
      const l = Math.floor(i / PIECES), p = i % PIECES, c = pieceBox(p), t = b.released[i]!;
      const x = c.x + buildingX(b.row), y = l * H + 2, out = p >= GRID ? 1.4 : 1;
      puffs.push({ t, x, y, z: c.z * 1.05, vx: Math.sign(c.x) * rnd() * 2, vy: -0.6, vz: Math.sign(c.z) * rnd() * 2 * out, size: 1.5 + rnd() * 1.5, life: 2.5 + rnd() * 2.5, water: false, seed: rnd() * 50 });
      for (let k = 0; k < 2; k++) rocks.push({ t, x: x + (rnd() - 0.5) * 3, y, z: c.z * 1.08, vx: (rnd() - 0.5) * 2.5, vy: rnd() * 1.5, vz: Math.sign(c.z) * (0.6 + rnd() * 2.6), size: 0.12 + rnd() * rnd() * 0.55, spin: rnd() * 9 });
    }
  }

  /** How violently things are breaking around this step, 0–1. */
  activity(step: number) {
    let n = 0;
    for (const b of this.bakes) if (b) for (const h of b.hits) if (h.t <= step && h.t > step - 40) n += h.size;
    return Math.min(1, n / 22);
  }

  update(position: number, buildings: Building[], camera: THREE.Camera) {
    const data = state.poses.image.data as Float32Array, width = PIECES * 3;
    buildings.forEach((building, row) => {
      const b = this.bakes[row], step = Math.floor(position);
      let roof: THREE.Matrix4 | null = null;
      for (let l = 0; l < LEVELS; l++) for (let p = 0; p < PIECES; p++) data[((row * LEVELS + l) * width + p * 3) * 4 + 3] = 0;
      if (b && b.frames && step >= b.first) {
        const f = Math.min(b.frames - 1.001, (position - b.first) / FRAME_STEPS), a = Math.floor(f), k = f - a, count = b.levels * PIECES, shift = this.shifts[row]!, floors = b.levels - 1;
        const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), c = new THREE.Vector3(), t = new THREE.Vector3();
        for (let i = 0; i < count; i++) {
          const from = b.released[i]!;
          if (from < 0 || step < from) continue;
          const l = Math.floor(i / PIECES), p = i % PIECES, o = (a * count + i) * 7, n = o + count * 7, w = b.poses;
          if (w[o]! === 0 && w[o + 1]! === 0) continue;
          q.set(w[o + 3]!, w[o + 4]!, w[o + 5]!, w[o + 6]!).slerp(q2.set(w[n + 3]!, w[n + 4]!, w[n + 5]!, w[n + 6]!), k);
          const low = shift[from * (floors + 2) + l]!, high = shift[from * (floors + 2) + l + 1]!, box = pieceBox(p);
          c.set(box.x + (low + high) / 2, l * H + (l === floors ? 0.7 : H / 2), box.z).applyQuaternion(q);
          t.set(w[o]! + (w[n]! - w[o]!) * k, w[o + 1]! + (w[n + 1]! - w[o + 1]!) * k, w[o + 2]! + (w[n + 2]! - w[o + 2]!) * k).sub(c);
          const at = ((row * LEVELS + l) * width + p * 3) * 4;
          data.set([t.x, t.y, t.z, 1, q.x, q.y, q.z, q.w, low, high, Math.min(1, (position - from) / 500), 0], at);
          if (l === floors && p === 5) roof = new THREE.Matrix4().compose(t, q, new THREE.Vector3(1, 1, 1));
        }
      }
      building.setRoofPose(roof);
    });
    state.poses.needsUpdate = true;

    for (const c of this.targets) {
      const down = Math.min(1, Math.max(0, (position - Math.min(...c.hit)) / 45));
      if (down === c.shown) continue;
      c.shown = down;
      this.m.makeRotationAxis(this.v.set(Math.sin(c.x * 7), 0, Math.cos(c.x * 7)), down * down * 1.48).setPosition(c.x, 0.1, c.z);
      this.m.multiply(new THREE.Matrix4().makeTranslation(-c.x, -0.1, -c.z)).multiply(c.rest);
      c.mesh.setMatrixAt(c.i, this.m);
      c.mesh.instanceMatrix.needsUpdate = true;
    }

    let n = 0;
    const alive: { d: number; v: number[] }[] = [];
    for (const list of this.puffs) for (const p of list) {
      const age = (position - p.t) / 100;
      if (age < 0 || age > p.life) continue;
      const u = age / p.life, slow = p.water ? age : (1 - Math.exp(-age * 1.1)) / 1.1;
      const x = p.x + p.vx * slow, z = p.z + p.vz * slow, y = p.y + (p.water ? p.vy * age - 4.9 * age * age : p.vy * slow + age * 0.25);
      if (y < (p.water ? -2.6 : -1)) continue;
      const size = p.size * (p.water ? 1 + u : 1 + 2.6 * Math.sqrt(u)), alpha = Math.min(1, age * 7) * (1 - u) ** 1.4 * (p.water ? 0.8 : 0.5);
      alive.push({ d: camera.position.distanceToSquared(this.v.set(x, y, z)), v: [x, y, z, size, alpha, p.seed + age * 0.12, p.water ? 1 : 0] });
    }
    alive.sort((a, b) => b.d - a.d);
    for (const { v } of alive.slice(-MAX_PUFFS)) { this.place.setXYZW(n, v[0]!, v[1]!, v[2]!, v[3]!); this.look.setXYZ(n, v[4]!, v[5]!, v[6]!); n++; }
    this.sprite.geometry.instanceCount = n;
    this.sprite.visible = n > 0;
    this.place.needsUpdate = this.look.needsUpdate = true;

    n = 0;
    const e = new THREE.Euler(), r = new THREE.Quaternion(), s = new THREE.Vector3();
    for (const list of this.rocks) for (const p of list) {
      const age = (position - p.t) / 100;
      if (age < 0 || n >= MAX_ROCKS) continue;
      const floor = 0.1, down = (p.vy + Math.sqrt(p.vy * p.vy + 19.62 * Math.max(0, p.y - floor))) / 9.81, a = Math.min(age, down);
      const z = p.z + p.vz * a, y = p.y + p.vy * a - 4.905 * a * a;
      if (z > 17 && z < 64 && age >= down) continue;
      this.m.compose(this.v.set(p.x + p.vx * a, Math.max(floor, y), z), r.setFromEuler(e.set(p.spin * a, p.spin * 2 + a, p.spin * 1.7 * a)), s.setScalar(p.size));
      this.rock.setMatrixAt(n++, this.m);
    }
    this.rock.count = n;
    this.rock.visible = n > 0;
    this.rock.instanceMatrix.needsUpdate = true;
  }
  private v = new THREE.Vector3();
}