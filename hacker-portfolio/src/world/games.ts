/**
 * Short games for one player or a whole room: a star rush, a race through the hoops,
 * and tag. Everybody gets the same seed and the same start time, so nothing but the
 * results has to be sent. Also the star that hides somewhere new every day.
 */
import * as THREE from 'three';
import type { createHide, Hit } from './hide';
import { sfx } from './sfx';

export type Kind = 'rush' | 'race' | 'tag' | 'hide';
export interface Game {
  kind: Kind;
  /** Decides where the stars are, and tells one game from the next. */
  seed: number;
  /** When it starts and ends, on this device's clock. */
  go: number;
  end: number;
}

/** Seconds a game lasts, at most. */
export const LASTS: Record<Kind, number> = { rush: 60, race: 150, tag: 90, hide: 105 };
/** Seconds of a prop hunt in which the hunter sees nothing. */
export const HIDING = 15;
export type Heat = 'cold' | 'warm' | 'hot';
export const GOLD = 3; // what a star on a roof is worth

export interface GameHooks {
  /** Whole seconds to the start or to the end, and this player's result so far. */
  onGame(phase: 'wait' | 'hide' | 'on', seconds: number, n: number, heat?: Heat): void;
  /** Stars caught, tenths of a second for a race (0 when not finished), seconds free in tag
   *  or hidden in a prop hunt, or for the hunter how many were found. */
  onGameOver(kind: Kind, n: number): void;
  /** This player has caught somebody. */
  onTagged(key: string): void;
  onDaily(): void;
}

/** The same numbers from the same seed, on every device. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOW = 12, HIGH = 4; // stars out at a time, on the ground and on roofs
const TOUCH = 2.5; // mascots keep 1.7 apart, so this is a tap on the shoulder

function starShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.27 : 0.62, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }).translate(0, 0, -0.08);
}

export function createGames(
  scene: THREE.Scene,
  /** A free place to stand, on the ground or on a roof. */
  spot: (rnd: () => number, high: boolean) => THREE.Vector3,
  hide: ReturnType<typeof createHide>,
  burst: (at: THREE.Vector3, color: string) => void,
  hooks: GameHooks,
) {
  const shape = starShape();
  const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.35 });
  const amber = mat('#ffb52e'), red = mat('#ff5a4d');
  const stars = Array.from({ length: LOW + HIGH }, (_, i) => {
    const o = new THREE.Mesh(shape, i < LOW ? amber : red);
    o.visible = false;
    if (i >= LOW) o.scale.setScalar(1.3);
    scene.add(o);
    return { o, y: 0, high: i >= LOW };
  });
  const daily = new THREE.Mesh(shape, mat('#ffd84a'));
  daily.scale.setScalar(1.9);
  daily.visible = false;
  scene.add(daily);
  // an arrow of light over whoever is "it"
  const mark = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff4a3a', fog: false }));
  mark.visible = false;
  scene.add(mark);

  let game: Game | null = null;
  let rnd = dice(1);
  let n = 0;
  let shown = ''; // what the page was told last
  let started = false;
  let it: string | null = null; // the key of the one who chases
  let me = '';
  let players: string[] = []; // who takes part; the others can't be caught
  let caught: string[] = []; // in a prop hunt, and hunting now themselves
  let hit: Hit | null = null; // what the hunter would zap now
  let heat: Heat = 'cold', feel = 0, lonely = 0, hidden = false;
  const seeking = () => !!game && game.kind === 'hide' && Date.now() >= game.go + HIDING * 1000;
  const hunter = () => game?.kind === 'hide' && started && !!it && (it === me || caught.includes(me));
  let held = 0; // until when the new one has to wait, so that the other can get away
  let free = 0; // seconds not being "it"

  const lay = (s: (typeof stars)[number]) => {
    s.o.position.copy(spot(rnd, s.high));
    s.y = s.o.position.y += 1.15;
    s.o.visible = true;
  };
  const clear = () => {
    for (const s of stars) s.o.visible = false;
    mark.visible = false;
    hit = null;
    if (hidden) hide.turn(hidden = false);
    hide.lay(null);
  };
  function over() {
    const g = game!;
    game = null;
    it = null;
    clear();
    hooks.onGameOver(g.kind, g.kind === 'hide' ? n : g.kind === 'tag' ? Math.round(free) : g.kind === 'race' ? 0 : n);
  }

  return {
    play(g: Game | null) {
      clear();
      game = g;
      started = false;
      n = free = held = lonely = feel = 0;
      caught = [];
      heat = 'cold';
      shown = '';
      it = null;
      if (g) rnd = dice(g.seed);
    },
    /** Who chases now, and who this player is. */
    chase(key: string | null, mine: string, keys: string[], found: string[]) {
      players = keys;
      if (game?.kind === 'hide') {
        if (found.includes(mine) && !caught.includes(mine)) sfx.wrong();
        caught = [...new Set([...caught, ...found])];
        it = key;
        me = mine;
        return;
      }
      if (key !== it && key === mine && started) { held = Date.now() + 2500; sfx.wrong(); }
      else if (key !== it && it === mine && started) sfx.right();
      it = key;
      me = mine;
    },
    /** The race was finished before the time was up. */
    done() { game = null; clear(); },
    kind: () => game?.kind ?? null,
    /** Nobody moves before the start, and a freshly caught player waits a moment. */
    frozen: () => !!game && (game.kind !== 'rush' && Date.now() < game.go || (it === me && (game.kind === 'tag' && Date.now() < held || game.kind === 'hide' && started && !seeking())) || (game.kind === 'hide' && Date.now() < held)),
    /** In a prop hunt: hidden as something, or what the hunter aims at. */
    hidden: () => hidden,
    aimed: () => hit,
    /** The button of the game: look like something else, or zap. False when it does nothing here. */
    act(pos: THREE.Vector3) {
      if (hidden) { if (Date.now() > held) { hide.turn(true); burst(pos, '#ffe48a'); sfx.token(); } return true; }
      if (!hit || Date.now() < held) return false;
      hide.zap(pos, hit);
      if (hit.key) { burst(hit.at, '#ff8d80'); sfx.bug(); if (!caught.includes(hit.key)) { caught = [...caught, hit.key]; hooks.onTagged(hit.key); } }
      else { sfx.wrong(); held = Date.now() + 2000; } // a wrong guess costs two seconds
      hit = null;
      return true;
    },
    /** The one who chases is a little faster. */
    pace: () => (game?.kind === 'tag' && it === me && started ? 1.14 : 1),
    hideDaily(seed: number | null) {
      daily.visible = seed !== null;
      if (seed !== null) daily.position.copy(spot(dice(seed), false)).y += 1.4;
    },
    marks: () => (game ? stars.filter((s) => s.o.visible).map((s) => ({ at: s.o.position, high: s.high })) : []),
    update(dt: number, now: number, pos: THREE.Vector3, playing: boolean, others: { key: string; pos: THREE.Vector3; prop: boolean }[], look: THREE.Vector3) {
      const near = (o: THREE.Object3D, r: number) => Math.hypot(o.position.x - pos.x, o.position.y - pos.y - 1.1, o.position.z - pos.z) < r;
      if (daily.visible) {
        daily.rotation.y = now * 1.4;
        if (playing && near(daily, 2.1)) { burst(daily.position, '#ffe48a'); daily.visible = false; sfx.finale(); hooks.onDaily(); }
      }
      if (!game) return;
      const t = Date.now();
      const left = Math.ceil(((t < game.go ? game.go : game.end) - t) / 1000);
      if (t < game.go) {
        const s = `w${left}`;
        if (s !== shown) { shown = s; hooks.onGame('wait', left, 0); if (left <= 3) sfx.ping(); }
        return;
      }
      if (!started) {
        started = true;
        sfx.honk(false);
        if (game.kind === 'rush') stars.forEach(lay);
        if (game.kind === 'hide') hide.lay(rnd);
      }
      if (t >= game.end) { over(); return; }
      if (game.kind === 'rush') for (const s of stars) {
        s.o.rotation.y = now * 2.6 + s.y;
        s.o.position.y = s.y + Math.sin(now * 3 + s.o.position.x) * 0.12;
        if (!playing || !near(s.o, 1.75)) continue;
        n += s.high ? GOLD : 1;
        burst(s.o.position, s.high ? '#ff8d80' : '#ffcf5c');
        sfx.hoop(n);
        lay(s);
      }
      if (game.kind === 'tag') {
        const chaser = it === me ? pos : others.find((o) => o.key === it)?.pos;
        mark.visible = !!chaser;
        if (chaser) { mark.position.copy(chaser).y += 4.5 + Math.sin(now * 5) * 0.15; mark.rotation.y = now * 2; }
        if (it !== me) free += dt;
        else if (t > held) {
          const hit = others.find((o) => players.includes(o.key) && Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < TOUCH && Math.abs(o.pos.y - pos.y) < 2.6);
          if (hit) { it = hit.key; burst(hit.pos, '#ff8d80'); sfx.bug(); hooks.onTagged(hit.key); }
        }
        n = Math.floor(free);
      }
      if (game.kind === 'hide') {
        const hunts = hunter(), on = seeking();
        if (it && hunts === hidden) { hidden = !hunts; hide.turn(hidden); burst(pos, '#ffe48a'); }
        const out = players.filter((k) => k !== it), gone = out.filter((k) => caught.includes(k));
        if (it === me) n = gone.length;
        else if (!hunts) n = Math.max(0, Math.floor((t - game.go) / 1000) - HIDING);
        lonely = players.length < 2 ? lonely + dt : 0;
        if (lonely > 2 || (on && out.length && gone.length === out.length)) { over(); return; }
        const secret = others.filter((o) => o.prop && players.includes(o.key));
        hit = hunts && on && t > held ? hide.aim(pos, look, secret) : null;
        if (hunts && on && (feel -= dt) < 0) { // now and then the hunter feels how near somebody is
          const d = Math.min(99, ...secret.map((o) => o.pos.distanceTo(pos)));
          heat = d < 9 ? 'hot' : d < 22 ? 'warm' : 'cold';
          feel = 2.5;
          if (heat !== 'cold') sfx.chirp(heat === 'hot' ? 1 : 0.4);
        }
        if (!on) {
          const s = `h${Math.ceil((game.go + HIDING * 1000 - t) / 1000)}`;
          if (s !== shown) { shown = s; hooks.onGame('hide', Number(s.slice(1)), 0); }
          return;
        }
      }
      const s = `${left}/${n}/${heat}`;
      if (s !== shown) { shown = s; hooks.onGame('on', left, n, heat); if (left <= 5) sfx.ping(); }
    },
    test: () => ({ game, n, it, me, caught, players, hidden, hit: hit && { key: hit.key, at: hit.at.toArray() }, heat, hide: hide.test(), stars: stars.filter((s) => s.o.visible).map((s) => s.o.position.toArray()), daily: daily.visible ? daily.position.toArray() : null }),
  };
}
