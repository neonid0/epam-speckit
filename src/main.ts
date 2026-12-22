import * as THREE from 'three/webgpu';
import { ORDER, buildingX, type ViewMode } from './scene/buildings';
import { state } from './scene/materials';
import { createWorld } from './scene/world';
import { STOREY, simulate, targetPeriod, type Response, type SystemId } from './sim/building';
import { G, RECORD_DT, makeGround, type GroundMotion } from './sim/ground';
import { COLORS, NAMES, buildControls, buildResults, buildTimeline, buildViews, running, type Running, type Settings } from './ui/panel';
import { createSound } from './ui/sound';

const settings: Settings = {
  floors: 16, pga: 0.8, soil: 'firm', duration: 24, isolationPeriod: 4, damperMass: 0.03,
  scale: 8, depth: 3.3, width: -2.2, inertia: true, stress: false, follow: !matchMedia('(prefers-reduced-motion: reduce)').matches, sound: false,
};
const FRICTION = 0.05;

async function start() {
  const world = await createWorld(document.getElementById('stage')!);
  const { camera, controls, buildings, forces } = world;
  let ground: GroundMotion, responses: Response[] = [], runs: Running[] = [];
  let position = 0, last = 0, playing = true, speed = 1, scale = 1, mode: ViewMode = 'section', dirty = false;
  const steps = () => ground.acc.length;

  const recompute = () => {
    dirty = false;
    ground = makeGround({ pga: settings.pga, soil: settings.soil, duration: settings.duration, seed: 1, resonancePeriod: targetPeriod('conventional', settings.floors) });
    responses = ORDER.map((id) => simulate(id, { floors: settings.floors, isolationPeriod: settings.isolationPeriod, friction: FRICTION, damperMass: settings.damperMass }, ground));
    runs = responses.map(running);
    buildings.forEach((b) => b.setFloors(settings.floors));
    timeline.paint(ground.acc, responses);
    position = Math.min(position, steps() - 1);
    last = Math.floor(position);
    buildings.forEach((b, i) => b.setDamage(responses[i]!, last));
    rescale();
  };
  let bakeTimer = 0;
  const rescale = () => {
    const roof = Math.max(...responses.map((r) => { let m = 0; for (let s = 0; s < r.steps; s++) m = Math.max(m, Math.abs(r.disp[s * (r.floors + 1) + r.floors]!)); return m; }));
    scale = Math.max(1, Math.min(settings.scale, 5.5 / roof, 1.3 / responses[2]!.peakSlide, (4.2 - 9 * settings.damperMass) / responses[3]!.peakStroke));
    clearTimeout(bakeTimer);
    bakeTimer = window.setTimeout(() => world.debris.request(responses, buildings, scale), 150);
  };
  const applyCut = () => {
    state.cut.value = mode === 'facade' ? 100 : settings.depth;
    state.split.value = mode === 'section' ? settings.width : -100;
    if (mode === 'frame') state.cut.value = 100;
    buildings.forEach((b) => b.setMode(mode));
  };

  const goal = { position: new THREE.Vector3(), target: new THREE.Vector3(), active: false };
  const fly = (p: number[], t: number[]) => { goal.position.fromArray(p); goal.target.fromArray(t); goal.active = true; };
  controls.addEventListener('start', () => (goal.active = false));
  const height = () => settings.floors * STOREY;
  const overview = () => fly([17, height() * 0.75 + 12, Math.max(124, (height() + 14) / 0.49)], [3, height() * 0.44, 0]);
  const focus = (id: SystemId) => { const x = buildingX(ORDER.indexOf(id)); fly([x + 20, height() * 0.7, 44 + (height() - 50) * 0.8], [x, height() * 0.5, 0]); };

  buildControls(settings, (key) => {
    if (['floors', 'pga', 'soil', 'duration', 'isolationPeriod', 'damperMass'].includes(key)) {
      dirty = true;
      if (key === 'soil') position = 0;
    } else if (key === 'scale') rescale();
    else applyCut();
    state.showStress.value = settings.stress ? 1 : 0;
  });
  const results = buildResults(focus);
  const seek = (f: number) => { position = f * (steps() - 1); last = Math.floor(position); buildings.forEach((b, i) => b.setDamage(responses[i]!, last)); };
  const toggle = () => { if (position >= steps() - 1.01) seek(0); playing = !playing; };
  const timeline = buildTimeline({ toggle, restart: () => { seek(0); playing = true; }, seek, speed: (v) => (speed = v) });
  addEventListener('resize', () => timeline.paint(ground.acc, responses));
  addEventListener('keydown', (e) => { if (e.code === 'Space' && !(e.target as HTMLElement).closest('button,input,select')) { e.preventDefault(); toggle(); } });

  const setMode = (m: ViewMode) => () => { mode = m; applyCut(); };
  const press = buildViews([
    { group: 'mode', label: 'Dış cephe', run: setMode('facade') }, { group: 'mode', label: 'Kesit', run: setMode('section') }, { group: 'mode', label: 'İskelet', run: setMode('frame') },
    { group: 'camera', label: 'Genel', run: overview },
    { group: 'camera', label: 'Odalar', run: () => fly([buildingX(0) + 5, 17, 17.5], [buildingX(0) + 2.4, 14.6, 0]) },
    { group: 'camera', label: 'Taban', run: () => fly([buildingX(2) - 10.5, 2.3, 13.2], [buildingX(2) - 2.5, 1.7, 4]) },
    { group: 'camera', label: 'Çatı', run: () => fly([buildingX(3) - 9, height() + 8.5, 23], [buildingX(3), height() + 3, 0]) },
    { group: 'camera', label: 'Sokak', run: () => fly([-60, 1.9, 11.2], [-20, 7.5, 7]) },
    { group: 'camera', label: 'Arka cadde', run: () => fly([-58, 5, -17], [-10, 11, -10]) },
    { group: 'camera', label: 'Kuş bakışı', run: () => fly([-72, 92, 88], [4, 10, -8]) },
  ]);

  const tags = ORDER.map((id) => {
    const small = document.createElement('small'), d = document.createElement('div');
    d.className = 'tag';
    d.style.borderColor = COLORS[id];
    d.append(NAMES[id], small);
    document.getElementById('labels')!.append(d);
    return { d, small };
  });

  recompute();
  press('Kesit');
  overview();
  camera.position.copy(goal.position);
  controls.target.copy(goal.target);
  const sound = createSound(), point = new THREE.Vector3(), offset = new THREE.Vector3();
  let clock = performance.now(), alarm = 0, time = 0;
  const stats = { frames: 0, start: clock, fps: 0 };

  const frame = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - clock) / 1000);
    clock = now;
    if (dirty) recompute();
    if (playing) {
      position = Math.min(steps() - 1, position + (dt * speed) / RECORD_DT);
      if (position >= steps() - 1) playing = false;
    }
    if (world.debris.busy && playing) position = Math.min(position, last);
    const step = Math.floor(position);
    for (let s = last + 1; s <= step; s++) buildings.forEach((b, i) => b.growDamage(responses[i]!, s));
    last = step;

    let level = 0;
    for (let s = Math.max(0, step - 60); s <= Math.min(steps() - 1, step + 5); s++) level = Math.max(level, Math.abs(ground.acc[s]!) / G);
    const pace = playing ? speed : 0.35;
    alarm += (Math.min(1, level * 9) - alarm) * Math.min(1, dt * 2.2);
    time += dt * (playing ? Math.max(0.25, speed) : pace);
    state.time.value = time;
    state.shake.value = playing ? Math.min(1, level * 1.6) : 0;
    const crash = world.debris.activity(step);
    world.life(time, dt * pace, alarm, Math.max(0, (position - world.debris.firstStep) / 100));
    buildings.forEach((b, i) => b.update(responses[i]!, position, scale, settings.damperMass));
    state.data.needsUpdate = true;
    world.debris.update(position, buildings, camera);
    forces.group.visible = settings.inertia;
    const cut = mode === 'section' ? Math.max(settings.depth, 0) + 0.5 : 7.9;
    if (settings.inertia) forces.update(buildings, responses, step, ground.acc[step]!, scale, Math.min(7.9, Math.max(cut, 6.9)));

    if (goal.active) {
      const k = 1 - Math.exp(-dt * 3.4);
      camera.position.lerp(goal.position, k);
      controls.target.lerp(goal.target, k);
      if (camera.position.distanceTo(goal.position) < 0.05) goal.active = false;
    }
    controls.update();
    camera.position.y = Math.max(-1.6, camera.position.y);
    // Standing still in space while the ground moves is the same as moving the camera against the ground.
    offset.set(settings.follow ? -ground.disp[step]! * scale : 0, 0, 0);
    camera.position.add(offset);
    camera.updateMatrixWorld();
    const away = camera.position.length();
    world.fog.near = 110 + away * 0.8;
    world.fog.far = 620 + away;
    world.render();
    buildings.forEach((b, i) => {
      const t = tags[i]!, r = responses[i]!;
      point.set(b.group.position.x + b.topShift, b.height + (b.id === 'damped' ? 10.5 : b.id === 'isolated' ? 6 : 8), 0).project(camera);
      const on = point.z < 1 && Math.abs(point.x) < 1.1 && Math.abs(point.y) < 1.1;
      t.d.hidden = !on;
      if (!on) return;
      const down = r.collapse !== null && step >= r.collapse.step;
      const crowded = camera.position.distanceTo(b.group.position) > 185 && i % 2 === 1;
      const top = Math.max(108, ((1 - point.y) / 2) * innerHeight) + (crowded ? 48 : 0);
      t.d.style.transform = `translate(${((point.x + 1) / 2) * innerWidth}px,${top}px) translate(-50%,-100%)`;
      t.small.textContent = down ? 'yıkıldı' : `çatı ${(r.disp[step * (r.floors + 1) + r.floors]! * 100).toFixed(0)} cm`;
    });
    camera.position.sub(offset);
    results(runs, step, `Hareketler ${scale.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} kat büyütülerek çiziliyor; sayılar gerçek değerlerdir. Kütle sönümleyici en çok rezonansta, izolatör en çok sert zeminde ve alçak binada işe yarar.`);
    timeline.draw(position / (steps() - 1), playing, position * RECORD_DT);
    sound(settings.sound, playing ? Math.abs(ground.acc[step]!) / G + crash * 1.2 : 0);
    stats.frames++;
    if (now - stats.start > 1000) { stats.fps = (stats.frames * 1000) / (now - stats.start); stats.frames = 0; stats.start = now; }
  };
  world.renderer.setAnimationLoop(frame);
  await new Promise((r) => setTimeout(r, 400));
  document.getElementById('loading')!.hidden = true;
  document.documentElement.dataset.ready = 'true';
  Object.assign(window, { lab: { stats, debris: world.debris, settings, seek, info: world.renderer.info, pause: () => (playing = false), play: () => (playing = true), look: (p: number[], t: number[]) => { goal.active = false; camera.position.fromArray(p); controls.target.fromArray(t); } } });
}

start().catch((e) => {
  console.error(e);
  document.getElementById('loading')!.replaceChildren('Sahne açılamadı. Güncel bir Chrome, Edge veya Safari ile tekrar dene.');
});
