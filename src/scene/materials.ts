import * as THREE from 'three/webgpu';
import {
  Fn, attribute, cameraViewMatrix, cross, dFdx, dFdy, float, frontFacing, int, ivec2, mix, mrt, normalGeometry, normalView, positionGeometry,
  positionView, smoothstep, step, texture, textureLoad, uniform, uv, varying, vec3, vec4,
} from 'three/tsl';
import { PIECES } from './pieces';
import { makeTextures } from './textures';

export const LEVELS = 48;
export const ROWS = 4;

export const state = {
  /** r: displacement (drawn metres), g: peak damage 0–1, b: storey demand 0–1, a: unused. One row per building. */
  data: new THREE.DataTexture(new Float32Array(LEVELS * ROWS * 4), LEVELS, ROWS, THREE.RGBAFormat, THREE.FloatType),
  /** Everything in front of `cut` and right of `split` (building metres) is removed. */
  /** Three texels per piece: offset + active flag, rotation, storey shift when it broke off. */
  poses: new THREE.DataTexture(new Float32Array(PIECES * 3 * LEVELS * ROWS * 4), PIECES * 3, LEVELS * ROWS, THREE.RGBAFormat, THREE.FloatType),
  cut: uniform(100),
  split: uniform(-100),
  showStress: uniform(0),
  time: uniform(0),
  shake: uniform(0),
};

let textures: ReturnType<typeof makeTextures>;
export const initMaterials = (anisotropy: number) => { textures = makeTextures(anisotropy); };

/* TSL attribute and node types are not precise enough for generic composition. */
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

const sampleRow = (row: number, level: N): N => (textureLoad as N)(state.data, ivec2(int(level), int(row)));

function layered(material: THREE.MeshStandardNodeMaterial, options: { cracks?: N; stress?: N; normal?: N; dust?: N }) {
  const surface: N = varying((attribute as N)('surface', 'vec3'));
  const extra: N = varying((attribute as N)('extra', 'vec3'));
  const tint: N = varying((attribute as N)('tint', 'vec3'));
  const layer = int(surface.x.add(0.5));
  const base: N = (texture as N)(textures.color, uv()).depth(layer);
  const detail: N = (texture as N)(textures.normal, uv()).depth(layer);
  let color: N = tint.mul(base.rgb.mul(1.12));
  if (options.cracks) {
    const c: N = texture(textures.cracks, uv().mul(0.45));
    const masonry = step(0.5, surface.x).mul(step(surface.x, 2.5)).add(step(3.5, surface.x).mul(step(surface.x, 4.5)));
    const spread = smoothstep(float(1).sub(options.cracks.mul(1.25)), float(1.15).sub(options.cracks.mul(1.1)), c.b);
    const wide = float(1).sub(smoothstep(0, options.cracks.mul(0.09).add(0.015), c.r));
    const fine = float(1).sub(smoothstep(0, options.cracks.mul(0.1).add(0.01), c.g)).mul(smoothstep(0.35, 0.8, options.cracks));
    const amount = wide.max(fine.mul(0.8)).mul(spread).mul(masonry).mul(step(0.02, options.cracks));
    color = mix(color, vec3(0.03, 0.025, 0.02), amount.mul(0.92));
  }
  if (options.dust) color = mix(color, vec3(0.3, 0.265, 0.225), options.dust.mul(texture(textures.cracks, uv().mul(0.21)).b.mul(0.55).add(0.35)));
  if (options.stress) color = mix(color, options.stress.rgb, options.stress.a);
  const open: N = frontFacing;
  material.colorNode = open.select(color, vec3(0));
  material.roughnessNode = detail.b.mul(surface.y).clamp(0.05, 1);
  material.metalnessNode = surface.z;
  material.emissiveNode = open.select(color.mul(extra.x).mul(vec3(1, 0.78, 0.5)), vec3(0.055, 0.047, 0.044));

  material.normalNode = Fn(() => {
    const n: N = (options.normal ?? normalView).toVar();
    const dp1: N = dFdx(positionView), dp2: N = dFdy(positionView), d1: N = dFdx(uv()), d2: N = dFdy(uv());
    const p1 = cross(dp2, n), p2 = cross(n, dp1);
    const t = p1.mul(d1.x).add(p2.mul(d2.x)), b = p1.mul(d1.y).add(p2.mul(d2.y));
    const k = t.dot(t).max(b.dot(b)).max(1e-12).inverseSqrt();
    const m = detail.xy.mul(2).sub(1);
    return t.mul(m.x.mul(k)).add(b.mul(m.y.mul(k))).add(n).normalize();
  })();
}

export function cityMaterial() {
  const m = new THREE.MeshStandardNodeMaterial();
  layered(m, {});
  return m;
}

/** Colour ramp for storey demand: calm blue, yellow near yield, red at yield. */
export const ramp = (x: N): N => mix(mix(vec3(0.05, 0.3, 0.75), vec3(0.95, 0.72, 0.08), smoothstep(0.15, 0.65, x)), vec3(0.9, 0.05, 0.03), smoothstep(0.65, 1, x));

export interface BuildingMaterialOptions { row: number; storey: number; cut?: boolean; rigid?: boolean; structure?: boolean; glass?: boolean }

export function buildingMaterial({ row, storey, cut = true, rigid = false, structure = false, glass = false }: BuildingMaterialOptions) {
  const m = new THREE.MeshStandardNodeMaterial();
  const level: N = rigid ? float(0) : (attribute as N)('level', 'float');
  const extra: N = (attribute as N)('extra', 'vec3');
  const p: N = positionGeometry;
  const lower: N = sampleRow(row, level), upper: N = sampleRow(row, level.add(1));
  let normal: N, dust: N;
  if (!rigid) {
    const t = p.y.div(storey).clamp(0, 1);
    const s = t.mul(t).mul(float(3).sub(t.mul(2)));
    const texel = (i: number): N => (textureLoad as N)(state.poses, ivec2(int(extra.z.add(0.5)).mul(3).add(i), int(level).add(row * LEVELS)));
    const pose: N = texel(0), turn: N = texel(1), torn: N = texel(2), loose = pose.w.greaterThan(0.5);
    const turned = (v: N): N => { const c = cross(turn.xyz, v).mul(2); return v.add(c.mul(turn.w)).add(cross(turn.xyz, c)); };
    const bend = s.mul(extra.y), home = p.add(vec3(0, level.mul(storey), 0));
    m.positionNode = loose.select(turned(home.add(vec3(mix(torn.x, torn.y, bend), 0, 0))).add(pose.xyz), home.add(vec3(mix(lower.r, upper.r, bend), 0, 0)));
    const world: N = varying(loose.select(turned(normalGeometry), normalGeometry));
    normal = cameraViewMatrix.mul(vec4(world, 0)).xyz.normalize().mul((frontFacing as N).select(1, -1));
    dust = varying(loose.select(torn.z, 0));
    m.mrtNode = mrt({ normal });
  }
  if (cut) m.maskNode = (varying(p.z) as N).lessThan(state.cut).or((varying(p.x) as N).lessThan(state.split));
  const damage: N = varying(rigid ? float(0) : upper.g), demand: N = varying(rigid ? float(0) : upper.b);
  if (glass) {
    m.transparent = true;
    m.depthWrite = false;
    m.colorNode = vec3(0.16, 0.21, 0.23);
    m.roughnessNode = float(0.06);
    m.metalnessNode = float(0.55);
    m.opacityNode = float(0.42).add(damage.mul(0.1));
    return m;
  }
  m.side = THREE.DoubleSide;
  m.shadowSide = THREE.DoubleSide;
  layered(m, { normal, dust, cracks: damage, ...(structure ? { stress: vec4(ramp(demand), state.showStress.mul(0.85)) } : {}) });
  return m;
}
