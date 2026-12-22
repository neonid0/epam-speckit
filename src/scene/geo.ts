import * as THREE from 'three/webgpu';
import { TILE } from './textures';

export interface Surface {
  color: number | [number, number, number];
  layer?: number;
  rough?: number;
  metal?: number;
  glow?: number;
  /** 1 bends with the storey, 0 rides rigidly on the floor below. */
  bend?: number;
}

const tmp = new THREE.Color();
const cache = new Map<number, [number, number, number]>();
function rgb(c: Surface['color']): [number, number, number] {
  if (typeof c !== 'number') return c;
  let v = cache.get(c);
  if (!v) cache.set(c, (v = tmp.setHex(c).toArray() as [number, number, number]));
  return v;
}

export class Geo {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private surface: number[] = [];
  private extra: number[] = [];
  private index: number[] = [];
  private stack: THREE.Matrix4[] = [];
  private matrix: THREE.Matrix4 | null = null;
  private v = new THREE.Vector3();

  /** With a piece function, long boxes are split at the cuts and every part is tagged with the piece it breaks off with. */
  constructor(private pieces?: { of(x: number, z: number): number; x: number[]; z: number[] }) {}

  private tag(start: number) {
    if (!this.pieces) return;
    let x = 0, z = 0;
    const n = this.position.length / 3 - start;
    for (let i = start; i < start + n; i++) { x += this.position[i * 3]!; z += this.position[i * 3 + 2]!; }
    const id = this.pieces.of(x / n, z / n);
    for (let i = start; i < start + n; i++) this.extra[i * 3 + 2] = id;
  }

  private localCuts(axis: 0 | 2, from: number, to: number) {
    const m = this.matrix?.elements, c: number[] = [];
    if (!this.pieces) return c;
    const dx = m ? m[axis * 4]! : axis === 0 ? 1 : 0, dz = m ? m[axis * 4 + 2]! : axis === 2 ? 1 : 0;
    const add = (cuts: number[], d: number, offset: number) => { if (Math.abs(d) > 0.99) for (const v of cuts) { const l = (v - offset) / d; if (l > from + 0.25 && l < to - 0.25) c.push(l); } };
    add(this.pieces.x, dx, m ? m[12]! : 0);
    add(this.pieces.z, dz, m ? m[14]! : 0);
    return c.sort((a, b) => a - b);
  }

  at(x: number, y: number, z: number, turn: number, draw: () => void, scale = 1) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(scale, scale, scale));
    return this.with(m, draw);
  }

  with(m: THREE.Matrix4, draw: () => void) {
    if (this.matrix) this.stack.push(this.matrix);
    const old = this.matrix;
    this.matrix = old ? old.clone().multiply(m) : m;
    draw();
    this.matrix = old;
    if (old) this.stack.pop();
    return this;
  }

  vertex(p: THREE.Vector3Like, n: THREE.Vector3Like, u: number, w: number, s: Surface) {
    const v = this.v.set(p.x, p.y, p.z);
    if (this.matrix) v.applyMatrix4(this.matrix);
    this.position.push(v.x, v.y, v.z);
    v.set(n.x, n.y, n.z);
    if (this.matrix) v.transformDirection(this.matrix);
    this.normal.push(v.x, v.y, v.z);
    const layer = s.layer ?? 0, t = TILE[layer]!;
    this.uv.push(u / t, w / t);
    this.color.push(...rgb(s.color));
    this.surface.push(layer, s.rough ?? 1, s.metal ?? 0);
    this.extra.push(s.glow ?? 0, s.bend ?? 1, 0);
    return this.position.length / 3 - 1;
  }

  quad(a: number[], b: number[], c: number[], d: number[], s: Surface) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
    const e1 = B.clone().sub(A), e2 = D.clone().sub(A), n = e1.clone().cross(C.clone().sub(A)).normalize();
    if (!n.lengthSq()) n.copy(e1).cross(e2).normalize();
    const w = e1.length(), h = e2.length(), w2 = C.distanceTo(D);
    const i = [this.vertex(A, n, 0, 0, s), this.vertex(B, n, w, 0, s), this.vertex(C, n, (w + w2) / 2, h, s), this.vertex(D, n, (w - w2) / 2, h, s)];
    this.index.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!);
    this.tag(i[0]!);
    return this;
  }

  /** Box from its centre in x/z and its bottom in y. Texture coordinates follow the box position in metres. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, s: Surface): this {
    const cx = this.localCuts(0, x - w / 2, x + w / 2), cz = this.localCuts(2, z - d / 2, z + d / 2);
    if (cx.length || cz.length) {
      const px = [x - w / 2, ...cx, x + w / 2], pz = [z - d / 2, ...cz, z + d / 2];
      for (let i = 1; i < px.length; i++) for (let j = 1; j < pz.length; j++) this.part((px[i]! + px[i - 1]!) / 2, y, (pz[j]! + pz[j - 1]!) / 2, px[i]! - px[i - 1]!, h, pz[j]! - pz[j - 1]!, s);
      return this;
    }
    return this.part(x, y, z, w, h, d, s);
  }

  private part(x: number, y: number, z: number, w: number, h: number, d: number, s: Surface) {
    const start = this.position.length / 3;
    const a = x - w / 2, b = x + w / 2, c = y + h, e = z - d / 2, f = z + d / 2;
    const face = (p: number[][], n: number[], uv: number[][]) => {
      const i = p.map((q, k) => this.vertex({ x: q[0]!, y: q[1]!, z: q[2]! }, { x: n[0]!, y: n[1]!, z: n[2]! }, uv[k]![0]!, uv[k]![1]!, s));
      this.index.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!);
    };
    face([[a, y, f], [b, y, f], [b, c, f], [a, c, f]], [0, 0, 1], [[a, y], [b, y], [b, c], [a, c]]);
    face([[b, y, e], [a, y, e], [a, c, e], [b, c, e]], [0, 0, -1], [[-b, y], [-a, y], [-a, c], [-b, c]]);
    face([[b, y, f], [b, y, e], [b, c, e], [b, c, f]], [1, 0, 0], [[-f, y], [-e, y], [-e, c], [-f, c]]);
    face([[a, y, e], [a, y, f], [a, c, f], [a, c, e]], [-1, 0, 0], [[e, y], [f, y], [f, c], [e, c]]);
    face([[a, c, f], [b, c, f], [b, c, e], [a, c, e]], [0, 1, 0], [[a, -f], [b, -f], [b, -e], [a, -e]]);
    face([[a, y, e], [b, y, e], [b, y, f], [a, y, f]], [0, -1, 0], [[a, e], [b, e], [b, f], [a, f]]);
    this.tag(start);
    return this;
  }

  add(g: THREE.BufferGeometry, s: Surface, m?: THREE.Matrix4) {
    const p = g.attributes.position!, n = g.attributes.normal!, t = g.attributes.uv;
    const draw = () => {
      const base = this.position.length / 3;
      for (let i = 0; i < p.count; i++) {
        this.vertex({ x: p.getX(i), y: p.getY(i), z: p.getZ(i) }, { x: n.getX(i), y: n.getY(i), z: n.getZ(i) }, t ? t.getX(i) : 0, t ? t.getY(i) : 0, s);
      }
      const count = g.index ? g.index.count : p.count;
      for (let i = 0; i < count; i++) this.index.push(base + (g.index ? g.index.getX(i) : i));
      this.tag(base);
    };
    if (m) this.with(m, draw); else draw();
    return this;
  }

  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, s: Surface, seg = 12) {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), s, new THREE.Matrix4().makeTranslation(x, y + h / 2, z));
  }

  ball(x: number, y: number, z: number, r: number, s: Surface, sy = 1, seg = 14) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), s, new THREE.Matrix4().makeScale(1, sy, 1).setPosition(x, y, z));
  }

  /** Round bar between two points. */
  bar(a: number[], b: number[], r: number, s: Surface, seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return this.add(new THREE.CylinderGeometry(r, r, l, seg), s, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  }

  get empty() { return this.index.length === 0; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('surface', new THREE.Float32BufferAttribute(this.surface, 3));
    g.setAttribute('extra', new THREE.Float32BufferAttribute(this.extra, 3));
    g.setIndex(this.index);
    return g;
  }
}
