import { G, SOILS, type SoilId } from '../sim/ground';
import { limitsFor, type Response, type SystemId } from '../sim/building';

export const NAMES: Record<SystemId, string> = {
  conventional: 'Geleneksel betonarme', reinforced: 'Güçlendirilmiş', isolated: 'Kayar taban izolatörlü', damped: 'Kütle sönümleyicili',
};
export const COLORS: Record<SystemId, string> = { conventional: '#f0bd55', reinforced: '#f0795a', isolated: '#5fb7ee', damped: '#cf9bec' };

export interface Settings {
  floors: number; pga: number; soil: SoilId; duration: number; isolationPeriod: number; damperMass: number;
  scale: number; depth: number; width: number; inertia: boolean; stress: boolean; follow: boolean; sound: boolean;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tr = (n: number, d: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

export function buildControls(s: Settings, changed: (key: keyof Settings) => void) {
  const root = $('controls');
  const range = (key: 'floors' | 'pga' | 'duration' | 'isolationPeriod' | 'damperMass' | 'scale' | 'depth' | 'width', label: string, min: number, max: number, step: number, show: (v: number) => string) => {
    const out = el('output', { textContent: show(s[key]) }), input = el('input', { type: 'range', min: `${min}`, max: `${max}`, step: `${step}`, value: `${s[key]}`, name: key });
    input.oninput = () => { s[key] = +input.value; out.textContent = show(s[key]); changed(key); };
    return el('label', { className: 'range' }, label, out, input);
  };
  const check = (key: 'inertia' | 'stress' | 'follow' | 'sound', label: string, color?: string) => {
    const input = el('input', { type: 'checkbox', checked: s[key], name: key });
    input.onchange = () => { s[key] = input.checked; changed(key); };
    const l = el('label', { className: 'check' }, input, label);
    if (color) { const i = el('i'); i.style.background = color; l.append(i); }
    return l;
  };
  const soil = el('select', { name: 'soil', ariaLabel: 'Zemin ve deprem türü' });
  for (const [id, v] of Object.entries(SOILS)) soil.append(el('option', { value: id, textContent: `Deprem: ${v.label.toLocaleLowerCase('tr')}` }));
  soil.append(el('option', { value: 'resonance', textContent: 'Rezonans testi (sürekli salınım)' }));
  soil.value = s.soil;
  soil.onchange = () => { s.soil = soil.value as SoilId; changed('soil'); };
  root.append(
    el('h1', { textContent: 'Deprem Laboratuvarı' }),
    range('floors', 'Kat sayısı', 16, 40, 1, (v) => `${v}`),
    range('pga', 'En yüksek yer ivmesi', 0.01, 1.2, 0.01, (v) => `${tr(v, 2)} g`),
    soil,
    range('duration', 'Sarsıntı süresi', 10, 60, 1, (v) => `${v} sn`),
    range('isolationPeriod', 'İzolatör periyodu', 2.5, 6, 0.1, (v) => `${tr(v, 1)} sn`),
    range('damperMass', 'Sönümleyici kütlesi', 0.01, 0.08, 0.005, (v) => `%${tr(v * 100, 1)}`),
    el('div', { className: 'group' },
      el('h2', { textContent: 'Görünüm' }),
      range('depth', 'Kesit derinliği', -5, 6, 0.1, (v) => `${tr(6 - v, 1)} m`),
      range('width', 'Kesit genişliği', -7, 7, 0.1, (v) => `${tr(7 - v, 1)} m`),
      range('scale', 'Hareket büyütme (üst sınır)', 1, 20, 1, (v) => `${v}×`)),
    el('div', { className: 'group' },
      check('inertia', 'Kuvvet okları'), legend(),
      check('stress', 'Kolon ve kiriş zorlanması'), gradient(),
      check('follow', 'Zeminle birlikte sarsıl'), check('sound', 'Ses')),
    el('p', { className: 'note', textContent: 'Eğitim amaçlı basitleştirilmiş model. Gerçek bina tasarımında kullanılamaz. Göçme anı hesaplanır; devrilme yönü ve parçaların düşüşü temsilidir.' }),
  );
  root.hidden = false;
}

function legend() {
  const d = el('div', { className: 'note' });
  d.style.margin = '0 0 6px 23px';
  for (const [c, t] of [['#ffb01f', 'kat atalet kuvveti'], ['#f5402f', 'taban kesme kuvveti'], ['#2bb9f2', 'yer ivmesi']] as const) {
    const i = el('span', { className: 'swatch' });
    i.style.cssText = `background:${c};display:inline-block;margin-right:6px`;
    d.append(el('div', {}, i, t));
  }
  return d;
}

function gradient() {
  const bar = el('div');
  bar.style.cssText = 'height:5px;border-radius:3px;background:linear-gradient(90deg,#3f8fe0,#f8dc45 60%,#f2402c)';
  const row = el('div', {}, el('span', { textContent: 'rahat' }), el('span', { textContent: 'akma sınırı' }));
  row.style.cssText = 'display:flex;justify-content:space-between';
  const d = el('div', { className: 'note' }, bar, row);
  d.style.margin = '0 0 6px 23px';
  return d;
}

export function running(r: Response) {
  const fallen = r.collapse?.step ?? Infinity;
  const drift = new Float32Array(r.steps), acc = new Float32Array(r.steps), shear = new Float32Array(r.steps), move = new Float32Array(r.steps);
  let a = 0, b = 0, c = 0, d = 0;
  for (let s = 0; s < r.steps; s++) {
    for (let i = 0; i < r.floors; i++) {
      a = Math.max(a, Math.abs(r.drift[s * r.floors + i]!));
      b = Math.max(b, Math.abs(r.acc[s * (r.floors + 1) + i + 1]!) / G);
    }
    c = Math.max(c, Math.abs(r.baseShear[s]!) / r.weight);
    d = Math.max(d, Math.abs(r.id === 'isolated' ? r.disp[s * (r.floors + 1)]! : r.damper[s]!));
    drift[s] = a; acc[s] = b; shear[s] = c; move[s] = d;
  }
  return { drift, acc, shear, move, fallen };
}
export type Running = ReturnType<typeof running>;

const STATES = [['Hafif hasar', '#8fd694'], ['Onarılabilir hasar', '#f2d16b'], ['Ağır hasar', '#f59a4c'], ['Göçme riski', '#ff7a66']] as const;

export function buildResults(focus: (id: SystemId) => void) {
  const root = $('results');
  root.append(el('h2', { textContent: 'Şu ana kadarki en büyük değerler' }));
  const cards = (Object.keys(NAMES) as SystemId[]).map((id) => {
    const swatch = el('span', { className: 'swatch' }), state = el('span', { className: 'state' });
    swatch.style.background = COLORS[id];
    const button = el('button', { type: 'button', title: 'Yakından bak' }, swatch, NAMES[id]);
    button.onclick = () => focus(id);
    const metric = (label: string) => {
      const fill = el('span'), value = el('b');
      fill.style.background = COLORS[id];
      return { row: el('div', { className: 'metric' }, label, el('div', { className: 'bar' }, fill), value), fill, value };
    };
    const m = [metric('Kat ötelenmesi'), metric('Kat ivmesi'), metric('Taban kuvveti')];
    if (id === 'isolated') m.push(metric('Taban kayması'));
    if (id === 'damped') m.push(metric('Kütle hareketi'));
    const head = el('div', { className: 'metric' }, 'Durum', el('span'), state);
    head.style.gridTemplateColumns = '88px 0 1fr';
    state.style.textAlign = 'right';
    root.append(el('div', { className: 'card' }, button, head, ...m.map((x) => x.row)));
    return { id, state, m };
  });
  const note = el('p', { className: 'note' });
  root.append(note);
  root.hidden = false;
  return (runs: Running[], step: number, text: string) => {
    const max = (k: Exclude<keyof Running, 'fallen'>) => Math.max(1e-6, ...runs.map((r) => r[k].at(-1)!));
    cards.forEach((c, i) => {
      const r = runs[i]!, limits = limitsFor(c.id), d = r.drift[step]!, level = limits.filter((l) => d > l).length;
      c.state.textContent = d < limits[0] * 0.4 ? 'Hasarsız' : STATES[level]![0];
      c.state.style.color = STATES[level]![1];
      if (step >= r.fallen) { c.state.textContent = 'Yıkıldı'; c.state.style.color = '#ff7a66'; }
      const set = (k: number, v: number, top: number, label: string) => { c.m[k]!.fill.style.transform = `scaleX(${Math.min(1, v / top)})`; c.m[k]!.value.textContent = label; };
      set(0, d, max('drift'), `%${tr(d * 100, 2)}`);
      set(1, r.acc[step]!, max('acc'), `${tr(r.acc[step]!, 2)} g`);
      set(2, r.shear[step]!, max('shear'), `%${tr(r.shear[step]! * 100, 1)} W`);
      if (c.m[3]) set(3, r.move[step]!, Math.max(1e-6, r.move.at(-1)!), `${tr(r.move[step]! * 100, 0)} cm`);
    });
    if (note.textContent !== text) note.textContent = text;
  };
}

export function buildTimeline(on: { toggle(): void; restart(): void; seek(fraction: number): void; speed(v: number): void }) {
  const root = $('timeline'), play = el('button', { type: 'button', className: 'play' }), again = el('button', { type: 'button', textContent: 'Baştan başlat' });
  play.onclick = on.toggle;
  again.onclick = on.restart;
  const canvas = el('canvas', { id: 'chart', tabIndex: 0, ariaLabel: 'Zaman çizgisi: yer ivmesi ve çatı hareketi' });
  canvas.setAttribute('role', 'slider');
  const speeds = el('div', { className: 'speeds' });
  for (const v of [0.1, 0.25, 0.5, 1]) {
    const b = el('button', { type: 'button', textContent: `${tr(v, v === 0.25 ? 2 : v === 1 ? 0 : 1)}×`, ariaPressed: `${v === 1}` });
    b.onclick = () => { speeds.querySelectorAll('button').forEach((x) => (x.ariaPressed = `${x === b}`)); on.speed(v); };
    speeds.append(b);
  }
  root.append(el('div', { className: 'buttons' }, play, again), canvas, speeds);
  root.hidden = false;
  const seek = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); on.seek(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width))); };
  canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); seek(e); };
  canvas.onpointermove = (e) => { if (e.buttons) seek(e); };
  const base = document.createElement('canvas');
  let position = 0;
  canvas.onkeydown = (e) => { const d = { ArrowLeft: -0.01, ArrowRight: 0.01 }[e.key]; if (d) { e.preventDefault(); on.seek(Math.max(0, Math.min(1, position + d))); } };

  const paint = (acc: Float64Array, responses: Response[]) => {
    const k = Math.min(devicePixelRatio, 2), w = Math.max(50, canvas.clientWidth) * k, h = 112 * k, g = base.getContext('2d')!;
    canvas.width = base.width = w;
    canvas.height = base.height = h;
    const n = acc.length, line = (read: (s: number) => number, y: number, amp: number, color: string, width: number) => {
      g.strokeStyle = color; g.lineWidth = width * k; g.beginPath();
      for (let s = 0; s < n; s += 2) g.lineTo((s / (n - 1)) * w, y - read(s) * amp);
      g.stroke();
    };
    g.font = `${11 * k}px system-ui`;
    g.strokeStyle = '#ffffff22';
    for (let t = 0; t * 100 < n; t += 5) { const x = ((t * 100) / (n - 1)) * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.fillStyle = '#b9bdb9'; if (x < w - 34 * k) g.fillText(`${t} sn`, x + 4 * k, h - 4 * k); }
    const pa = acc.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    line((s) => acc[s]! / pa, h * 0.2, h * 0.17, '#dfe5e8', 1);
    const tops = responses.map((r) => (s: number) => r.disp[s * (r.floors + 1) + r.floors]! - (r.id === 'isolated' ? 0 : 0));
    const peak = Math.max(1e-6, ...responses.map((r) => { let m = 0; for (let s = 0; s < r.steps; s++) m = Math.max(m, Math.abs(r.disp[s * (r.floors + 1) + r.floors]!)); return m; }));
    tops.forEach((f, i) => line((s) => f(s) / peak, h * 0.64, h * 0.23, COLORS[responses[i]!.id], 1.4));
    g.fillStyle = '#171d21cc';
    g.fillRect(0, 0, 118 * k, 15 * k); g.fillRect(0, h * 0.38, 170 * k, 15 * k);
    g.fillStyle = '#f3efe6';
    g.fillText('Yer ivmesi', 4 * k, 11 * k);
    g.fillText(`Çatı hareketi (en çok ${tr(peak * 100, 0)} cm)`, 4 * k, h * 0.38 + 11 * k);
  };
  return {
    paint,
    draw(fraction: number, playing: boolean, seconds: number) {
      position = fraction;
      const g = canvas.getContext('2d')!, x = fraction * canvas.width;
      g.clearRect(0, 0, canvas.width, canvas.height);
      if (base.width) g.drawImage(base, 0, 0);
      g.fillStyle = '#171d2199';
      g.fillRect(x, 0, canvas.width - x, canvas.height);
      g.fillStyle = '#f0b34a';
      g.fillRect(x - 1.5, 0, 3, canvas.height);
      const label = playing ? 'Duraklat' : 'Oynat';
      if (play.textContent !== label) play.textContent = label;
      canvas.setAttribute('aria-valuenow', seconds.toFixed(1));
    },
  };
}

export function buildViews(items: { label: string; run(): void; group: string }[]) {
  const root = $('views');
  let last = '';
  for (const item of items) {
    if (last && last !== item.group) root.append(el('span', { className: 'sep' }));
    last = item.group;
    const b = el('button', { type: 'button', textContent: item.label, ariaPressed: 'false' });
    b.dataset.group = item.group;
    b.onclick = () => { root.querySelectorAll<HTMLButtonElement>(`[data-group="${item.group}"]`).forEach((x) => (x.ariaPressed = `${x === b}`)); item.run(); };
    root.append(b);
  }
  root.hidden = false;
  return (label: string) => [...root.querySelectorAll('button')].find((b) => b.textContent === label)?.click();
}
