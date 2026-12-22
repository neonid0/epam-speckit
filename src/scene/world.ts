import * as THREE from 'three/webgpu';
import { mrt, normalView, output, pass, renderOutput, vec4 } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { createBuildings } from './buildings';
import { createCity } from './city';
import { Forces } from './forces';
import { Debris } from './debris';
import { createLife, createRiver } from './life';
import { initMaterials } from './materials';

export async function createWorld(host: HTMLElement) {
  const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  host.append(renderer.domElement);
  await renderer.init();
  initMaterials(8);

  const scene = new THREE.Scene();
  const sun = new THREE.Vector3(-0.62, 0.52, 0.72).normalize();
  const sky = new SkyMesh();
  sky.scale.setScalar(6000);
    sky.rayleigh.value = 1.3;
  sky.mieCoefficient.value = 0.0064;
  sky.cloudCoverage.value = 0.42;
  sky.cloudDensity.value = 0.45;
  sky.sunPosition.value.copy(sun);
  sky.showSunDisc.value = 0;
  const skyScene = new THREE.Scene();
  skyScene.add(sky);
  const environment = new THREE.PMREMGenerator(renderer).fromScene(skyScene, 0.01, 1, 20000);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.33;
  sky.showSunDisc.value = 1;
  scene.add(sky);
  const fog = (scene.fog = new THREE.Fog(new THREE.Color(1.75, 1.85, 1.95), 150, 700));

  const light = new THREE.DirectionalLight(0xffdcb0, 5.2);
  light.position.copy(sun).multiplyScalar(190);
  light.castShadow = true;
  light.shadow.mapSize.set(4096, 4096);
  Object.assign(light.shadow.camera, { left: -88, right: 88, top: 95, bottom: -62, near: 10, far: 420 });
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.06;
  light.shadow.radius = 1.6;
  scene.add(light, light.target);

  const { material } = createCity(scene);
  createRiver(scene, sun);
  const buildings = createBuildings();
  buildings.forEach((b) => scene.add(b.group));
  const forces = new Forces();
  scene.add(forces.group);
  const life = createLife(scene, material);
  const debris = new Debris(scene, material);

  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.3, 7000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 3;
  controls.maxDistance = 260;
  controls.maxPolarAngle = Math.PI * 0.53;
  controls.zoomToCursor = true;

  const main = pass(scene, camera, { samples: 4 });
  main.setMRT(mrt({ output, normal: normalView }));
  const color = main.getTextureNode('output'), normal = main.getTextureNode('normal'), depth = main.getTextureNode('depth');
  const occlusion = ao(depth, normal, camera);
  occlusion.resolutionScale = 0.5;
  occlusion.radius.value = 1.6;
  occlusion.samples.value = 12;
  const soft = denoise(occlusion.getTextureNode(), { depth, normal, camera } as never) as unknown as { r: never };
  const lit = color.mul(vec4(soft.r, soft.r, soft.r, 1));
  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  pipeline.outputNode = renderOutput(lit.add(bloom(lit.min(vec4(12)) as never, 0.035, 0.3, 4) as never));

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  return { renderer, scene, camera, controls, buildings, forces, life, debris, fog, render: () => pipeline.render() };
}
