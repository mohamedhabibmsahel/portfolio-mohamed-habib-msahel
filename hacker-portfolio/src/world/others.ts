/** The other players on the map: their mascots, moving as they do, and their names. */
import * as THREE from 'three';
import { HEROES, SKINS, type HeroId } from './cast';
import { NEAR } from './hide';

/** What a player is doing, as sent over the network. */
export const MODE = { ground: 0, air: 1, ride: 2, climb: 3, swim: 4, wings: 5, wave: 6, glide: 7, dance: 8 } as const;

export interface Other { key: string; name: string; hero: HeroId }

/** What a player can say without words. */
export const REACTIONS = ['😂', '❤️', '👏', '😮', '🎉'];

/** Hips, arms and a turn, the same for everybody so that a group dances in step. */
export function dance(set: (n: string, x: number, y: number, z: number) => void, o: THREE.Object3D, part: Record<string, THREE.Object3D | undefined>, pos: THREE.Vector3, turn: number, now: number) {
  const b = now * Math.PI * 2, s = Math.sin(b), c = Math.sin(b * 2), up = Math.floor(now / 2) % 2;
  set('ArmL', up ? 0 : -1.2 + s * 0.6, 0, up ? 2 + c * 0.3 : 0.7);
  set('ArmR', up ? 0 : -1.2 - s * 0.6, 0, up ? -2 + c * 0.3 : -0.7);
  set('LegL', Math.max(0, s) * -0.7, 0, 0.08);
  set('LegR', Math.max(0, -s) * -0.7, 0, -0.08);
  set('Head', 0, s * 0.3, s * 0.16);
  if (part.Body) part.Body.rotation.x = 0;
  o.position.copy(pos);
  o.position.y += Math.abs(c) * 0.16;
  o.rotation.set(0, turn + (up ? now * Math.PI : s * 0.3), s * 0.07, 'YXZ');
}

const LATE = 0.26; // seconds they are shown behind, so that there is always a next position
const APART = 1.7; // between two mascots, so that rings and wings stay clear

interface Snap { t: number; p: THREE.Vector3; turn: number; mode: number }
interface Ghost {
  hero: HeroId;
  group: THREE.Group;
  part: Record<string, THREE.Object3D>;
  snaps: Snap[];
  pos: THREE.Vector3;
  turn: number;
  mode: number;
  speed: number;
  stride: number;
  beat: number;
  label: HTMLElement;
  shown: boolean;
  /** The last reaction, and how long it still floats over them. */
  said: string;
  /** What they are hiding as, and its number. */
  prop: THREE.Object3D | null;
  as: number;
  until: number;
}

const angle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function createOthers(
  scene: THREE.Scene,
  labels: HTMLElement | null,
  load: (hero: HeroId) => Promise<THREE.Object3D>,
  env: () => THREE.Texture | null,
  face: THREE.Material,
  scale: number,
  /** The things players hide as, null while the file is on its way, and a puff when one is found. */
  thing: (i: number) => THREE.Object3D | null,
  found: (at: THREE.Vector3) => void,
) {
  const ghosts = new Map<string, Ghost>();
  const early = new Map<string, string>(); // a position can arrive before the name does
  const models = new Map<HeroId, Promise<THREE.Object3D>>();
  const shiny = new Set<THREE.MeshStandardMaterial>();
  let clock = 0;
  let mine = ''; // this player's key
  let dead = false;

  /** A model of their own, so that nothing done to this player's mascot shows on theirs. */
  const model = (id: HeroId) => {
    let m = models.get(id);
    if (!m) {
      m = load(id).then((o) => {
        const done = new Set<THREE.Material>();
        o.traverse((x) => {
          const mat = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (!mat?.emissive || done.has(mat)) return;
          done.add(mat);
          mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 1.1);
          mat.color.multiplyScalar(HEROES[id].shade);
          mat.envMap = env();
          shiny.add(mat);
        });
        o.getObjectByName('Face')?.traverse((x) => { if ((x as THREE.Mesh).isMesh) { (x as THREE.Mesh).material = face; x.renderOrder = 2; } });
        return o;
      });
      models.set(id, m);
      m.catch(() => models.delete(id));
    }
    return m;
  };

  async function dress(key: string, g: Ghost, id: HeroId) {
    g.hero = id;
    const from = await model(id);
    if (dead || g.hero !== id || ghosts.get(key) !== g) return;
    const body = from.clone(true);
    if (id === 'chameleon') { // each one in a skin of its own
      const skin = SKINS[hash(key) % SKINS.length];
      const own = new Map<THREE.Material, THREE.Material>();
      body.traverse((x) => {
        const mesh = x as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        const i = mat ? ['Skin', 'Skin2', 'Glow'].indexOf(mat.name) : -1;
        if (!mat || i < 0) return;
        let c = own.get(mat) as THREE.MeshStandardMaterial | undefined;
        if (!c) {
          c = mat.clone();
          c.color.set(skin[i]).multiplyScalar(HEROES[id].shade);
          if (i === 2) c.emissive.set(skin[2]);
          own.set(mat, c);
          shiny.add(c);
        }
        mesh.material = c;
      });
    }
    g.part = {};
    body.traverse((o) => { g.part[o.name] ??= o; });
    g.group.clear();
    g.group.add(body);
  }

  function drop(key: string) {
    const g = ghosts.get(key);
    if (!g) return;
    ghosts.delete(key);
    scene.remove(g.group);
    if (g.prop) scene.remove(g.prop);
    g.label.remove();
  }

  const set = (g: Ghost, n: string, x: number, y: number, z: number, k: number) => {
    const o = g.part[n];
    if (!o) return;
    o.rotation.x += (x - o.rotation.x) * k;
    o.rotation.y += (y - o.rotation.y) * k;
    o.rotation.z += (z - o.rotation.z) * k;
  };

  function pose(g: Ghost, dt: number, now: number) {
    const k = 1 - Math.exp(-14 * dt);
    const ground = g.mode === MODE.ground || g.mode === MODE.wave;
    if (g.mode === MODE.dance) { dance((n, x, y, z) => set(g, n, x, y, z, k), g.group, g.part, g.pos, g.turn, now); return; }
    const run = ground ? Math.min(1, g.speed / 9.5) : 0;
    g.stride += dt * (4 + g.speed * 1.25);
    const s = Math.sin(g.stride);
    let lean = 0, bend = run * 0.17;
    if (g.mode === MODE.wings) {
      g.beat += dt * 2.2;
      const z = 1.42 + Math.sin(g.beat * Math.PI * 2) * 0.6;
      set(g, 'ArmL', 0, 0, z, k); set(g, 'ArmR', 0, 0, -z, k);
      set(g, 'LegL', 0.95, 0, 0, k); set(g, 'LegR', 0.8, 0, 0, k);
      set(g, 'Head', -0.35, 0, 0, k);
      bend = Math.min(0.8, 0.25 + g.speed * 0.035);
    } else if (g.mode === MODE.ride) {
      set(g, 'LegL', 0.7, 0, 0, k); set(g, 'LegR', 0.25, 0, 0, k);
      set(g, 'ArmL', 0.7, 0, 0.35, k); set(g, 'ArmR', -2.5, 0, 0, k);
      set(g, 'Head', -0.2, 0, 0, k);
      bend = 0.55;
    } else if (g.mode === MODE.climb) {
      const c = Math.sin(g.pos.y * 2.6);
      set(g, 'ArmL', -2.3 - c * 0.5, 0, 0.35, k); set(g, 'ArmR', -2.3 + c * 0.5, 0, -0.35, k);
      set(g, 'LegL', -0.5 + c * 0.45, 0, 0.3, k); set(g, 'LegR', -0.5 - c * 0.45, 0, -0.3, k);
      set(g, 'Head', -0.3, 0, 0, k);
    } else if (g.mode === MODE.swim) {
      g.beat += dt * (0.5 + Math.min(1, g.speed / 9.5) * 0.7);
      const c = Math.sin(g.beat * Math.PI * 2), l = Math.sin(now * (5 + g.speed * 0.7));
      set(g, 'ArmL', -1.5 + c * 0.7, 0, 0.75 + c * 0.55, k); set(g, 'ArmR', -1.5 + c * 0.7, 0, -0.75 - c * 0.55, k);
      set(g, 'LegL', 0.35 + l * 0.45, 0, 0.1, k); set(g, 'LegR', 0.35 - l * 0.45, 0, -0.1, k);
      set(g, 'Head', -Math.min(0.5, g.speed * 0.05), 0, 0, k);
      lean = Math.min(0.42, g.speed * 0.045);
      bend = Math.min(0.75, g.speed * 0.075);
    } else if (!ground) {
      const wide = g.mode === MODE.glide;
      set(g, 'LegL', -0.3, 0, 0, k); set(g, 'LegR', 0.2, 0, 0, k);
      set(g, 'ArmL', wide ? 0.15 : -0.5, 0, wide ? 1.35 : 0.6, k); set(g, 'ArmR', wide ? 0.15 : -0.5, 0, wide ? -1.35 : -0.6, k);
      set(g, 'Head', 0.1, 0, 0, k);
      bend = wide ? 0.5 : 0;
    } else {
      set(g, 'LegL', s * 0.95 * run, 0, 0, k); set(g, 'LegR', -s * 0.95 * run, 0, 0, k);
      if (g.mode === MODE.wave) {
        const [from, to] = HEROES[g.hero].wave;
        const u = 0.5 + Math.sin(now * 9) * 0.6;
        set(g, 'ArmL', from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u, k * 0.6);
      } else set(g, 'ArmL', -s * 0.85 * run, 0, 0.1, k);
      set(g, 'ArmR', s * 0.85 * run, 0, -0.1, k);
      set(g, 'Head', Math.sin(now * 1.4) * 0.03, run ? 0 : Math.sin(now * 0.55 + g.stride) * 0.3, 0, k);
    }
    const body = g.part.Body;
    if (body) body.rotation.x += (bend - body.rotation.x) * k;
    const cape = g.part.Cape;
    if (cape) cape.rotation.x += (Math.min(1, g.speed * 0.06) + Math.sin(now * 4) * 0.03 - cape.rotation.x) * k;
    g.group.position.copy(g.pos);
    g.group.position.y += run * Math.abs(Math.cos(g.stride)) * 0.09;
    g.group.rotation.set(lean, g.turn, 0, 'YXZ');
  }

  const at = new THREE.Vector3();
  return {
    /** Who is here now, without this player. */
    roster(list: Other[], me: string) {
      mine = me;
      const keep = new Set(list.map((p) => p.key));
      for (const key of [...ghosts.keys()]) if (!keep.has(key)) drop(key);
      for (const p of list) {
        let g = ghosts.get(p.key);
        if (!g) {
          const label = document.createElement('bdi');
          label.hidden = true;
          labels?.append(label);
          g = { hero: p.hero, group: new THREE.Group(), part: {}, snaps: [], pos: new THREE.Vector3(), turn: 0, mode: 0, speed: 0, stride: 0, beat: 0, label, shown: false, said: '', until: 0, prop: null, as: -1 };
          g.group.scale.setScalar(scale);
          g.group.visible = false;
          scene.add(g.group);
          ghosts.set(p.key, g);
          dress(p.key, g, p.hero).catch(console.warn);
          const first = early.get(p.key);
          if (first) this.moved(p.key, first);
        } else if (g.hero !== p.hero) dress(p.key, g, p.hero).catch(console.warn);
        if (!g.until) g.label.textContent = p.name;
        g.label.dataset.name = p.name;
      }
      early.clear();
    },
    moved(key: string, what: string) {
      const g = ghosts.get(key);
      if (!g) { early.set(key, what); return; }
      const [body, said = ''] = what.split(';');
      if (said !== g.said) {
        const face = REACTIONS[Number(said[0])];
        if (face && g.snaps.length) { g.until = 3; g.label.textContent = `${g.label.dataset.name} ${face}`; }
        const as = said[0] === '9' ? Number(said[1]) : -1;
        if (as !== g.as) {
          if (as < 0 && g.shown) found(g.pos);
          if (g.prop) scene.remove(g.prop);
          g.prop = null;
          g.as = as;
        }
        g.said = said;
      }
      const n = body.split(',').map(Number);
      if (n.length !== 5 || !n.every(Number.isFinite) || Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])) > 3000) return;
      const snap: Snap = { t: clock, p: new THREE.Vector3(n[0] / 10, n[1] / 10, n[2] / 10), turn: n[3] / 10, mode: n[4] };
      const last = g.snaps.at(-1);
      if (!last || last.p.distanceTo(snap.p) > 14) g.snaps = [snap]; // new here, or teleported
      else {
        // nothing is sent while they stand still, so the wait does not count as movement
        if (snap.t - last.t > 0.3) g.snaps = [{ ...last, t: snap.t - 0.2 }];
        g.snaps.push(snap);
        if (g.snaps.length > 12) g.snaps.shift();
      }
    },
    update(dt: number, now: number, camera: THREE.PerspectiveCamera) {
      clock += dt;
      for (const g of ghosts.values()) {
        if (g.until && (g.until = Math.max(0, g.until - dt)) === 0) g.label.textContent = g.label.dataset.name ?? '';
        const s = g.snaps;
        const t = clock - LATE;
        while (s.length > 1 && s[1].t <= t) s.shift();
        g.group.visible = s.length > 0;
        if (!s.length) continue;
        const a = s[0], b = s[1];
        const u = b ? Math.min(1, Math.max(0, (t - a.t) / Math.max(0.01, b.t - a.t))) : 0;
        at.copy(a.p);
        let turn = a.turn;
        if (b) { at.lerp(b.p, u); turn += angle(a.turn, b.turn) * u; }
        const moved = g.shown ? Math.hypot(at.x - g.pos.x, at.z - g.pos.z) / Math.max(dt, 1e-3) : 0;
        g.speed += (Math.min(40, moved) - g.speed) * (1 - Math.exp(-10 * dt));
        g.pos.copy(at);
        g.turn = turn;
        g.mode = (u > 0.5 && b ? b : a).mode;
        g.shown = true;
        if (g.as >= 0) { // nothing may show that this is a person
          if (!g.prop && (g.prop = thing(g.as))) scene.add(g.prop);
          g.group.visible = false;
          g.label.hidden = true;
          g.stride += dt * g.speed * 1.2;
          g.prop?.position.copy(g.pos).setY(g.pos.y + (g.speed > 1 ? Math.abs(Math.sin(g.stride)) * 0.12 : 0));
          if (g.prop) g.prop.rotation.y = g.turn;
          continue;
        }
        pose(g, dt, now);

        at.y += 3.5;
        const d = at.distanceTo(camera.position);
        at.project(camera);
        const seen = at.z < 1 && Math.abs(at.x) < 1.05 && Math.abs(at.y) < 1.05;
        g.label.hidden = !seen;
        if (!seen) continue;
        const size = Math.min(1, Math.max(0.72, 18 / d));
        g.label.style.transform = `translate(-50%,-100%) translate(${((at.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - at.y) / 2 * innerHeight).toFixed(1)}px) scale(${size.toFixed(2)})`;
        g.label.style.zIndex = String(Math.max(0, 500 - Math.round(d)));
      }
    },
    /** How far this player has to step aside so that nobody stands in anybody else. */
    aside(p: THREE.Vector3, out: THREE.Vector3) {
      out.set(0, 0, 0);
      for (const [key, g] of ghosts) {
        if (!g.shown || g.mode === MODE.ride || Math.abs(g.pos.y - p.y) > 2.4) continue;
        const apart = g.as >= 0 ? NEAR : APART;
        let dx = p.x - g.pos.x, dz = p.z - g.pos.z, d = Math.hypot(dx, dz);
        if (d >= apart) continue;
        if (d < 0.02) { const r = hash(mine) % 7; dx = Math.cos(r) * 0.02; dz = Math.sin(r) * 0.02; d = 0.02; }
        // Each sees the other a moment late, so two in one spot would step the same way
        // for ever. They turn off to different sides instead.
        const r = (mine < key ? 0.7 : -0.7) * (1 - d / apart), c = Math.cos(r), s = Math.sin(r);
        [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
        out.x += (dx / d) * (apart - d);
        out.z += (dz / d) * (apart - d);
      }
      return out;
    },
    /** They dim with the town, like everything else. */
    light(v: number) { for (const m of shiny) m.envMapIntensity = v; },
    /** For the little map. */
    list: () => [...ghosts].filter(([, g]) => g.shown).map(([key, g]) => ({ key, pos: g.pos, prop: g.as >= 0 })),
    spots: () => [...ghosts.values()].filter((g) => g.shown && g.as < 0).map((g) => g.pos),
    test: () => [...ghosts].map(([key, g]) => ({ key, hero: g.hero, pos: g.pos.toArray(), mode: g.mode, speed: g.speed, parts: Object.keys(g.part).length, as: g.as, prop: !!g.prop, label: g.label.textContent, hidden: g.label.hidden })),
    dispose() { dead = true; for (const key of [...ghosts.keys()]) drop(key); },
  };
}
