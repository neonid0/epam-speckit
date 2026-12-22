import * as THREE from 'three/webgpu';
import { STOREY, type Response } from '../sim/building';
import type { Building } from './buildings';

const AMBER = new THREE.Color(1, 0.5, 0.03), RED = new THREE.Color(0.95, 0.06, 0.04), CYAN = new THREE.Color(0.02, 0.55, 0.9);
const COUNT = 4 * 41 + 8;

/** Inertia force per floor (amber), base shear (red) and ground acceleration (blue) as arrows. */
export class Forces {
  readonly group = new THREE.Group();
  private shaft: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private i = 0;
  private m = new THREE.Matrix4();

  constructor() {
    const material = new THREE.MeshBasicNodeMaterial();
    const shaft = new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
    const head = new THREE.ConeGeometry(1, 1, 28).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
    this.shaft = new THREE.InstancedMesh(shaft, material, COUNT);
    this.head = new THREE.InstancedMesh(head, material, COUNT);
    for (const m of [this.shaft, this.head]) {
      m.frustumCulled = false;
      for (let i = 0; i < COUNT; i++) m.setColorAt(i, AMBER);
      this.group.add(m);
    }
  }

  private arrow(x: number, y: number, z: number, length: number, r: number, color: THREE.Color) {
    const l = Math.abs(length), k = Math.sign(length);
    if (l < 0.12 || this.i >= COUNT) return;
    const h = Math.min(l * 0.5, r * 4.5);
    this.m.makeScale(k * (l - h), r, k * r).setPosition(x, y, z);
    this.shaft.setMatrixAt(this.i, this.m);
    this.m.makeScale(k * h, r * 2.3, k * r * 2.3).setPosition(x + k * (l - h), y, z);
    this.head.setMatrixAt(this.i, this.m);
    this.shaft.setColorAt(this.i, color);
    this.head.setColorAt(this.i, color);
    this.i++;
  }

  update(buildings: Building[], responses: Response[], step: number, groundAcc: number, scale: number, z: number) {
    this.i = 0;
    responses.forEach((r, k) => {
      const b = buildings[k]!, x0 = b.group.position.x, n = r.floors;
      for (let i = 1; i <= n; i++) {
        const force = (-r.floorMass * r.acc[step * (n + 1) + i]!) / 1e6;
        const side = Math.sign(force) * 7.5;
        this.arrow(x0 + side + r.disp[step * (n + 1) + i]! * scale, b.base + i * STOREY - 0.3, z, Math.max(-5.4, Math.min(5.4, force * 6)), 0.19, AMBER);
      }
      const shear = -r.baseShear[step]! / r.weight;
      this.arrow(x0 - Math.sign(shear) * 4 + r.disp[step * (n + 1)]! * scale, b.base + 1.1, z + 1.6, shear * 38, 0.34, RED);
      this.arrow(x0 - Math.sign(groundAcc) * 3, 0.45, z + 2.9, groundAcc * 1.6, 0.26, CYAN);
    });
    for (const m of [this.shaft, this.head]) {
      m.count = this.i;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    }
  }
}
