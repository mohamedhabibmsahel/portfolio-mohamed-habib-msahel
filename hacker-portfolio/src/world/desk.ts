/**
 * What makes the desk map a game of its own: keys that go down under the mascot
 * and type, a mouse he rides to move the pointer, and a monitor that opens
 * projects. The desk itself comes from blender/desk.py, the mouse from deskprops.py.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowPadMaterial, keyMaterial } from './materials';
import { sfx } from './sfx';

/** What the monitor writes. The number keys open `apps` in this order. */
export interface Screen {
  apps: { id: string; name: string; body: string }[];
  hint: string;
  none: string;
}

/** Written by desk.py: keys are [label, code, x, z, width, depth], the rest is in metres. */
export interface DeskLayout {
  keys: [string, string, number, number, number, number][];
  key: number[]; // underside, top, and how far a key goes down
  mat: number[]; // x, z, width, depth
  screen: number[]; // x, y, z, width, height
}

const COLORS = ['#e8705a', '#2f9c95', '#f2b441', '#7a4b7d', '#1f6fb5', '#1d3557', '#4e8b57', '#f08a24', '#c92a24'];
const W = 1152, H = 648;
const TRAVEL = 0.5;
// The mouse's back in steps, from its buttons to its tail: [from, to, height].
const BACK = [[-7.8, -5.4, 3], [-5.4, -2.8, 3.9], [-2.8, 5.2, 4.6], [5.2, 7.4, 3.2]];
const REACH = [12.6, 7.9]; // how far the mouse can go from the middle of its mat

export function createDesk(
  scene: THREE.Scene,
  layout: DeskLayout,
  boxes: number[][],
  make: (name: string) => THREE.Object3D,
  icons: Record<string, string>,
  words: Screen,
  onOpen: (id: string | null) => void,
) {
  // ── keys: one mesh, each corner knowing which key it belongs to ───────────
  const { keys } = layout;
  const [under, top] = layout.key;
  const down = new Float32Array(keys.length); // 0..1, how far each key is down
  const flash = new Float32Array(keys.length); // held down for a moment by the real keyboard
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 2048;
  const ink = atlas.getContext('2d')!;
  const digit = (code: string) => (code.startsWith('Digit') ? +code[5] - 1 : -1);
  const parts = keys.map(([name, code, x, z, w, d], i) => {
    const h = top - under;
    const g = new RoundedBoxGeometry(w, h, d, 2, 0.24);
    const p = g.attributes.position, n = p.count;
    const n9 = digit(code);
    const c = new THREE.Color(n9 >= 0 && n9 < words.apps.length ? COLORS[n9] : code === 'Enter' ? '#c92a24' : name.length === 1 || code === 'Space' ? '#e8e6ee' : '#414968');
    const at = new Float32Array(n * 3), hue = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      if (p.getY(k) > 0) { p.setX(k, p.getX(k) * (1 - 0.32 / w)); p.setZ(k, p.getZ(k) * (1 - 0.32 / d)); } // narrower on top
      at.set([i, p.getX(k) / 3.1 + 0.5, p.getZ(k) / 3.1 + 0.5], k * 3);
      hue.set([c.r, c.g, c.b], k * 3);
    }
    g.translate(x, (under + top) / 2, z);
    g.setAttribute('key', new THREE.BufferAttribute(at, 3));
    g.setAttribute('hue', new THREE.BufferAttribute(hue, 3));
    g.deleteAttribute('uv');
    ink.fillStyle = '#fff'; // read as "how much ink"; the shader picks light or dark
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.font = `600 ${name.length > 1 ? 80 : 148}px "Fredoka Variable", sans-serif`;
    ink.fillText(name, (i % 8) * 256 + 128, Math.floor(i / 8) * 256 + 136);
    return g;
  });
  const letters = new THREE.CanvasTexture(atlas);
  letters.flipY = false;
  letters.anisotropy = 8;
  const hits = Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, -9)); // x, z and moment of the last presses
  const caps = new THREE.Mesh(mergeGeometries(parts), keyMaterial(letters, down, hits, TRAVEL));
  caps.frustumCulled = false;
  scene.add(caps);
  const x0 = Math.min(...keys.map((k) => k[2] - k[4] / 2)), x1 = Math.max(...keys.map((k) => k[2] + k[4] / 2));
  const z0 = Math.min(...keys.map((k) => k[3] - k[5] / 2)), z1 = Math.max(...keys.map((k) => k[3] + k[5] / 2));
  boxes.push([x0, 0, z0, x1, top, z1]);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 0.5, z1 - z0 + 0.5).rotateX(-Math.PI / 2), glowPadMaterial(hits));
  pad.position.set((x0 + x1) / 2, under + 0.02, (z0 + z1) / 2);
  scene.add(pad);
  let hitAt = 0;
  let sink = 0;
  let on = -1; // the key he stands on

  // ── mouse ─────────────────────────────────────────────────────────────────
  const [matX, matZ] = layout.mat;
  const mouse = make('Mouse');
  mouse.rotation.y = Math.PI;
  scene.add(mouse);
  const off = { x: 0, z: 6.5 }; // the pointer starts clear of the icons
  const hull = BACK.map(() => { const b = [0, 0, 0, 0, 0, 0]; boxes.push(b); return b; });
  const buttons = [mouse.getObjectByName('ButtonL')!, mouse.getObjectByName('ButtonR')!];
  const wheel = mouse.getObjectByName('Wheel')!;
  let press = 0;
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 21).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; void main(){ float d = length(max(abs(p) - vec2(.35, .5), 0.)); gl_FragColor = vec4(.04, .03, .10, .62 * smoothstep(.5, .1, d)); }',
  }));
  scene.add(shade);
  const cord = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: '#23242d' }));
  scene.add(cord);
  function place() {
    const x = matX + off.x, z = matZ + off.z;
    mouse.position.set(x, 0.24, z);
    shade.position.set(x, 0.26, z);
    BACK.forEach(([a, b, h], i) => { hull[i].splice(0, 6, x - 4.2, 0.2, z + a, x + 4.2, h, z + b); });
    cord.geometry.dispose();
    const end = new THREE.Vector3(matX, 0.4, -8.6);
    const from = new THREE.Vector3(x, 1.1, z - 7.4);
    const bend = (z - 7.4 + 8.6) * 0.45;
    cord.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      from, new THREE.Vector3(x + 0.4, 0.55, z - 7.4 - bend * 0.5), new THREE.Vector3((x + matX) / 2 + 2 * Math.sin(bend), 0.5, z - 7.4 - bend * 1.4), end,
    ]), 22, 0.26, 6);
  }
  place();

  // ── monitor ───────────────────────────────────────────────────────────────
  const [sx, sy, sz, sw, sh] = layout.screen;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  picture.generateMipmaps = true;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: picture, fog: false, color: '#e6e6e6' }));
  glass.position.set(sx, sy, sz + 0.06);
  scene.add(glass);
  const arrow = document.createElement('canvas');
  arrow.width = arrow.height = 96;
  const ag = arrow.getContext('2d')!;
  ag.beginPath();
  [[6, 4], [6, 74], [24, 58], [36, 88], [50, 82], [38, 53], [62, 51]].forEach(([x, y]) => ag.lineTo(x, y));
  ag.closePath();
  ag.lineWidth = 8; ag.lineJoin = 'round'; ag.strokeStyle = '#1d2440'; ag.stroke();
  ag.fillStyle = '#fff'; ag.fill();
  const arrowMap = new THREE.CanvasTexture(arrow);
  arrowMap.colorSpace = THREE.SRGBColorSpace;
  const pointer = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2).translate(1.9, -1.9, 0), new THREE.MeshBasicMaterial({ map: arrowMap, transparent: true, fog: false }));
  scene.add(pointer);

  const pics: Record<string, HTMLImageElement> = {};
  for (const { id } of words.apps) {
    if (!icons[id]) continue;
    const i = new Image();
    i.onload = () => { stale = true; };
    i.src = icons[id];
    pics[id] = i;
  }
  let stale = true;
  let text = '';
  let open: string | null = null;
  let miss = false;
  let hover = -1; // an app, or -2 for the window's close button
  let clock = '';
  const cell = (i: number) => ({ x: 96 + (i % 5) * 196, y: 92 + Math.floor(i / 5) * 226, w: 176, h: 200 });
  const CLOSE = { x: W - 190, y: 78, w: 70, h: 70 };
  const plainText = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9+]/g, '');
  const match = () => (plainText(text) ? words.apps.findIndex((a) => plainText(a.name).includes(plainText(text))) : -1);
  const font = (px: number, weight = 500) => { g.font = `${weight} ${px}px "Fredoka Variable", sans-serif`; };
  const round = (x: number, y: number, w: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  /** Text over several lines, the last one cut short with an ellipsis. */
  function wrap(s: string, x: number, y: number, width: number, line: number, max: number) {
    const lines = [''];
    for (const w of s.split(' ')) {
      const l = lines.length - 1;
      if (g.measureText(`${lines[l]} ${w}`).width < width) lines[l] = `${lines[l]} ${w}`.trim(); else lines.push(w);
    }
    lines.slice(0, max).forEach((l, i) => g.fillText(i === max - 1 && lines.length > max ? `${l}…` : l, x, y + i * line));
  }
  function badge(i: number, x: number, y: number, size: number) {
    const { id, name } = words.apps[i];
    const pic = pics[id];
    g.save();
    g.beginPath(); g.roundRect(x, y, size, size, size * 0.22); g.clip();
    if (pic?.complete && pic.naturalWidth) {
      const s = Math.min(pic.naturalWidth, pic.naturalHeight);
      g.drawImage(pic, (pic.naturalWidth - s) / 2, (pic.naturalHeight - s) / 2, s, s, x, y, size, size);
    } else {
      g.fillStyle = COLORS[i]; g.fillRect(x, y, size, size);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; font(size * 0.5, 600);
      g.fillText(id === 'contact' ? '@' : name[0], x + size / 2, y + size * 0.53);
    }
    g.restore();
  }
  function paint() {
    const sky = g.createLinearGradient(0, 0, W * 0.5, H);
    sky.addColorStop(0, '#2a2f6b'); sky.addColorStop(0.55, '#7a4b8f'); sky.addColorStop(1, '#f08a6a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) { // dunes
      g.fillStyle = ['#a3527f', '#6d3a72', '#3b2a5c'][i];
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 24) g.lineTo(x, H - 150 + i * 46 + Math.sin(x * 0.006 + i * 2.1) * 38 + Math.sin(x * 0.013 + i) * 14);
      g.lineTo(W, H); g.fill();
    }
    g.textBaseline = 'middle';
    font(26, 600); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText('Mohamed Habib Msahel', 32, 40);
    g.textAlign = 'right'; g.fillText(clock, W - 32, 40);
    const found = match();
    words.apps.forEach((a, i) => {
      const c = cell(i);
      if (i === hover || i === found) round(c.x, c.y, c.w, c.h, 22, i === found ? 'rgba(255,213,138,.55)' : 'rgba(255,255,255,.28)');
      badge(i, c.x + 34, c.y + 12, 108);
      round(c.x + 122, c.y + 2, 40, 40, 20, '#1d2440');
      font(25, 600); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), c.x + 142, c.y + 23);
      font(22, 600); g.shadowColor = 'rgba(20,10,40,.7)'; g.shadowBlur = 8;
      wrap(a.name, c.x + 88, c.y + 144, 172, 25, 2);
      g.shadowBlur = 0;
    });
    // what he has typed
    round(W / 2 - 330, H - 92, 660, 62, 31, 'rgba(251,247,239,.96)');
    g.textAlign = 'left'; font(27, 500);
    g.fillStyle = text ? '#1d2440' : '#5b6076';
    const line = miss ? words.none : text || words.hint;
    g.fillText(line, W / 2 - 298, H - 60);
    if (text && !miss) { g.fillStyle = '#c92a24'; g.fillRect(W / 2 - 294 + g.measureText(line).width, H - 77, 4, 34); }
    const i = words.apps.findIndex((a) => a.id === open);
    if (i >= 0) {
      g.fillStyle = 'rgba(20,16,48,.5)'; g.fillRect(0, 0, W, H);
      round(100, 66, W - 200, H - 132, 30, '#fbf7ef');
      round(100, 66, W - 200, 94, 30, COLORS[i]); g.fillRect(100, 120, W - 200, 40);
      font(36, 600); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(words.apps[i].name, 136, 115);
      round(CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 20, hover === -2 ? '#fff' : 'rgba(255,255,255,.25)');
      g.strokeStyle = hover === -2 ? '#1d2440' : '#fff'; g.lineWidth = 7; g.lineCap = 'round';
      const cx = CLOSE.x + 35, cy = CLOSE.y + 35;
      g.beginPath(); g.moveTo(cx - 13, cy - 13); g.lineTo(cx + 13, cy + 13); g.moveTo(cx + 13, cy - 13); g.lineTo(cx - 13, cy + 13); g.stroke();
      badge(i, 140, 204, 250);
      font(31, 500); g.fillStyle = '#1d2440'; g.textAlign = 'left';
      wrap(words.apps[i].body, 430, 226, 570, 42, 7);
    }
    picture.needsUpdate = true;
    stale = false;
  }

  function show(id: string | null) {
    if (id === open) return;
    open = id;
    if (id) { text = ''; miss = false; }
    stale = true;
  }
  const choose = (id: string | null) => { show(id); onOpen(id); };
  const inside = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const under_ = (x: number, y: number) => (open ? (inside(CLOSE, x, y) ? -2 : -1) : words.apps.findIndex((_, i) => inside(cell(i), x, y)));
  function click(x: number, y: number) {
    const i = under_(x, y);
    if (open) choose(null); else if (i >= 0) choose(words.apps[i].id);
  }
  const at = () => ({ x: Math.min(W - 6, (0.5 + off.x / (2 * REACH[0])) * W), y: Math.min(H - 6, (0.5 + off.z / (2 * REACH[1])) * H) });

  function type(i: number) {
    const [name, code, x, z] = keys[i];
    hits[hitAt++ % hits.length].set(x, z, now);
    sfx.key(code === 'Space' || code === 'Enter');
    miss = false;
    const n = digit(code);
    if (n >= 0 && words.apps[n]) choose(words.apps[n].id);
    else if (code === 'Escape') { text = ''; if (open) choose(null); }
    else if (code === 'Backspace') text = text.slice(0, -1);
    else if (code === 'Enter') {
      const m = match();
      if (m >= 0) choose(words.apps[m].id); else if (text) { miss = true; text = ''; }
    } else if (!open && (code === 'Space' || name.length === 1)) text = (text + (code === 'Space' ? ' ' : name)).slice(-22);
    stale = true;
  }
  const keyAt = (x: number, z: number) => keys.findIndex((k) => Math.abs(x - k[2]) <= k[4] / 2 + 0.17 && Math.abs(z - k[3]) <= k[5] / 2 + 0.17);
  const aboard = (p: THREE.Vector3) => p.y > 2.6 && p.y < 5 && Math.abs(p.x - matX - off.x) < 4.7 && Math.abs(p.z - matZ - off.z) < 8;

  let now = 0;
  let flew = 0;
  return {
    /** How far the ground under him has given way. */
    sink: () => sink,
    /** Keys spring back, so he jumps higher from them. */
    spring: (p: THREE.Vector3) => p.y < top + 0.3 && p.y > top - 0.3 && keyAt(p.x, p.z) >= 0,
    /** Standing on the mouse, walking drives it. Takes what it can of a step and moves him along. */
    ride(p: THREE.Vector3, d: { x: number; z: number }) {
      if (!aboard(p)) return;
      for (const [k, max] of [['x', REACH[0]], ['z', REACH[1]]] as const) {
        const to = Math.min(max, Math.max(-max, off[k] + d[k] * 0.9));
        const moved = to - off[k];
        off[k] = to;
        p[k] += moved;
        d[k] -= moved / 0.9;
      }
      place();
    },
    /** Where the camera turns so that the monitor is in the picture. */
    face: (p: THREE.Vector3) => Math.atan2(p.x - sx, p.z - sz) * 0.55,
    /** The visitor's own key, shown on the desk. The number keys and Escape work for real. */
    real(code: string) {
      const i = keys.findIndex((k) => k[1] === code);
      if (i < 0) return;
      flash[i] = 0.16;
      if (digit(code) >= 0 || code === 'Escape') type(i);
    },
    /** The visitor clicked or tapped the picture. */
    tap(ray: THREE.Raycaster) {
      const h = ray.intersectObject(glass)[0];
      if (!h?.uv) return false;
      sfx.click();
      click(h.uv.x * W, (1 - h.uv.y) * H);
      return true;
    },
    show,
    redraw() { stale = true; },
    /** He is on the keyboard or the mouse, where an open window stays open. */
    busy: (p: THREE.Vector3) => aboard(p) || (p.x > x0 - 2 && p.x < x1 + 2 && p.z > z0 - 7 && p.z < z1 + 8 && p.y < 9),
    update(dt: number, time: number, p: THREE.Vector3, grounded: boolean) {
      now = time;
      const k = grounded && Math.abs(p.y - top) < 0.12 ? keyAt(p.x, p.z) : -1;
      if (k !== on) { on = k; if (k >= 0) type(k); }
      for (let i = 0; i < keys.length; i++) {
        flash[i] = Math.max(0, flash[i] - dt);
        const want = i === on || flash[i] ? 1 : 0;
        down[i] += (want - down[i]) * (1 - Math.exp(-(want ? 34 : 18) * dt));
      }
      sink = on >= 0 ? down[on] * TRAVEL : 0;

      if (!grounded) flew += dt;
      else {
        if (flew > 0.18 && aboard(p)) { press = 1; sfx.click(); const c = at(); click(c.x, c.y); }
        flew = 0;
      }
      press = Math.max(0, press - dt * 4);
      buttons[0].rotation.x = press * 0.05;
      wheel.rotation.x = off.z * 0.9;
      const c = at();
      const h = under_(c.x, c.y);
      if (h !== hover) { hover = h; stale = true; }
      pointer.position.set(sx + (c.x / W - 0.5) * sw, sy - (c.y / H - 0.5) * sh, sz + 0.12);
      pointer.scale.setScalar(1 - press * 0.25);
      const t = new Date().toTimeString().slice(0, 5);
      if (t !== clock) { clock = t; stale = true; }
      if (stale) paint();
    },
    test: () => ({ text, open, hover, on: on >= 0 ? keys[on][1] : null, mouse: { ...off } }),
  };
}
