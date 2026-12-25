/** The challenges out on the map: bugs that hide, and a course of hoops against the clock. */
import * as THREE from 'three';
import data from './hunt.json';
import { sfx } from './sfx';
import type { MapId } from './cast';

export const BUGS = data.town.bugs.length;
/** The slowest times for gold and silver, in seconds. Finishing at all is bronze. */
export const medals = (map: MapId) => [Math.round(data[map].length / 8.6), Math.round(data[map].length / 5.6)];

export interface HuntHooks {
  /** A bug was found. */
  onBug(index: number): void;
  /** A hoop of the course was passed: how many so far, of how many. */
  onHoop(passed: number, total: number): void;
  /** The clock, every frame of a run. */
  onClock(seconds: number): void;
  /** The course is finished. */
  onFinish(seconds: number): void;
}

const AMBER = '#ffcf5c';

/** A ladybird the size of a cat, with six legs and a worried look. */
function bug() {
  const g = new THREE.Group();
  const mat = (color: string, glow = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: glow });
  const red = mat('#e23a2c', 0.35), black = mat('#1b1626'), white = mat('#ffffff', 0.4);
  const ball = (m: THREE.Material, r: number, x: number, y: number, z: number, sy = 1, sz = 1) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m);
    o.position.set(x, y, z);
    o.scale.set(1, sy, sz);
    g.add(o);
    return o;
  };
  ball(red, 0.5, 0, 0.4, 0, 0.78, 1.15);
  ball(black, 0.3, 0, 0.4, 0.52);
  for (const s of [-1, 1]) {
    ball(white, 0.11, s * 0.14, 0.52, 0.74);
    ball(black, 0.055, s * 0.14, 0.53, 0.84);
    for (const [x, y, z] of [[0.24, 0.72, 0.14], [0.34, 0.6, -0.24], [0.13, 0.72, -0.34]]) ball(black, 0.1, s * x, y, z, 0.45);
    for (const z of [0.25, 0, -0.25]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.3, 3, 6), black);
      leg.position.set(s * 0.5, 0.17, z);
      leg.rotation.z = s * 0.75;
      g.add(leg);
    }
    const feeler = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.26, 3, 6), black);
    feeler.position.set(s * 0.13, 0.76, 0.66);
    feeler.rotation.set(0.5, 0, -s * 0.4);
    g.add(feeler);
  }
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.018, 5, 24, Math.PI), black);
  seam.rotation.y = Math.PI / 2;
  seam.position.y = 0.4;
  seam.scale.set(1.15, 0.8, 1);
  g.add(seam);
  return g;
}

export function createHunt(scene: THREE.Scene, map: MapId, puff: (at: THREE.Vector3) => void, hooks: HuntHooks) {
  const { bugs: at, course } = data[map];
  const bugs = at.map(([x, y, z], i) => {
    const o = bug();
    o.position.set(x, y, z);
    o.rotation.y = i * 2.4;
    scene.add(o);
    return { o, y, turn: i * 2.4, got: 0 };
  });
  let chirp = 0;

  // ── the course ────────────────────────────────────────────────────────────
  const next = new THREE.Group(); // the hoop to go through now, with a light over it
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(2, 0.16, 10, 40), new THREE.MeshBasicMaterial({ color: AMBER, fog: false }));
  const shine = (r: number, h: number, color: string) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 20, 1, true).translate(0, h / 2, 0),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } },
        vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform vec3 c; varying float h; void main(){ gl_FragColor = vec4(c, .5 * (1. - h) * (1. - h)); }',
      }),
    );
    return m;
  };
  next.add(hoop, shine(0.7, 46, AMBER));
  const after = new THREE.Mesh(new THREE.TorusGeometry(2, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0.45, fog: false }));
  const arrow = new THREE.Mesh(
    new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0.75], [0.55, 0], [0.2, 0], [0.2, -0.55], [-0.2, -0.55], [-0.2, 0], [-0.55, 0]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.14, bevelEnabled: false }).rotateX(Math.PI / 2 - 0.35),
    new THREE.MeshBasicMaterial({ color: AMBER, fog: false }));
  const hint = shine(0.9, 40, '#ff7a6a');
  next.visible = after.visible = arrow.visible = hint.visible = false;
  scene.add(next, after, arrow, hint);
  let leg = -1; // the hoop he is running to, or -1 when there is no run
  let clock = 0;
  let from: THREE.Vector3 | null = null; // where he waits for the start
  let hinted = 0;
  const p = new THREE.Vector3();
  const centre = (i: number, out: THREE.Vector3) => out.set(course[i][0], course[i][1] + 1.75, course[i][2]);
  function lay() {
    const on = leg >= 0 && leg < course.length;
    next.visible = arrow.visible = on;
    after.visible = on && leg + 1 < course.length;
    if (!on) return;
    const to = course[Math.min(course.length - 1, leg + 1)], from = course[Math.max(0, leg - 1)];
    centre(leg, next.position);
    next.rotation.y = Math.atan2(to[0] - from[0], to[2] - from[2]);
    if (after.visible) { centre(leg + 1, after.position); after.rotation.y = Math.atan2(to[0] - course[leg][0], to[2] - course[leg][2]); }
  }

  return {
    /** What was already found on an earlier visit. */
    restore(found: number[]) { for (const i of found) if (bugs[i]) { bugs[i].got = 1; bugs[i].o.visible = false; } },
    /** Begins the course, or ends it. The clock waits for the first step, or runs at once in a race. */
    run(on: boolean, now = false) { leg = on ? 0 : -1; clock = now ? 1e-6 : 0; from = null; lay(); if (on) hooks.onHoop(0, course.length); },
    running: () => leg >= 0,
    /** Where to look: the hoop he is running to. */
    goal: () => (leg >= 0 && leg < course.length ? course[leg] : null),
    /** A light over the nearest bug, for a few seconds. */
    hint(pos: THREE.Vector3) {
      const near = bugs.filter((b) => !b.got).sort((a, b) => a.o.position.distanceTo(pos) - b.o.position.distanceTo(pos))[0];
      if (!near) return null;
      hinted = 14;
      hint.position.copy(near.o.position);
      return near.o.position;
    },
    marks: () => ({ hoop: leg >= 0 ? course[leg] : null, bug: hinted > 0 ? hint.position : null }),
    update(dt: number, now: number, pos: THREE.Vector3, playing: boolean) {
      let close = 99;
      bugs.forEach((b, i) => {
        if (b.got >= 1) return;
        const o = b.o;
        if (b.got) { // off it goes
          b.got = Math.min(1, b.got + dt * 1.1);
          o.position.y += dt * 7 * b.got;
          o.rotation.y += dt * 16;
          o.scale.setScalar(1.15 * (1 - b.got ** 3));
          if (b.got >= 1) o.visible = false;
          return;
        }
        const d = o.position.distanceTo(pos);
        close = Math.min(close, d);
        const scared = d < 7 ? 1 : 0.25;
        o.rotation.y = b.turn + Math.sin(now * 1.3 + i) * 0.5;
        o.rotation.z = Math.sin(now * 22 + i) * 0.05 * scared;
        o.position.y = b.y + Math.abs(Math.sin(now * 5 + i)) * 0.16 * scared;
        o.scale.setScalar(1.15);
        if (playing && d < 1.9) {
          b.got = 0.01;
          hinted = 0;
          puff(o.position);
          sfx.bug();
          hooks.onBug(i);
        }
      });
      // a chirp that gets quicker as he comes closer
      chirp -= dt;
      if (playing && close < 15 && chirp < 0) { chirp = 0.25 + close * 0.11; sfx.chirp(1 - close / 15); }
      hinted = Math.max(0, hinted - dt);
      hint.visible = hinted > 0;

      if (leg < 0 || leg >= course.length) return;
      from ??= pos.clone();
      if (clock || Math.hypot(pos.x - from.x, pos.z - from.z) > 0.5) { clock += dt; hooks.onClock(clock); }
      hoop.scale.setScalar(1 + Math.sin(now * 6) * 0.04);
      p.copy(pos).setY(pos.y + 1.1);
      arrow.position.copy(pos).setY(pos.y + 3.5 + Math.sin(now * 6) * 0.08);
      arrow.lookAt(next.position.x, Math.max(arrow.position.y - 3, Math.min(arrow.position.y + 3, next.position.y)), next.position.z);
      if (p.distanceTo(next.position) < 2.35) {
        leg++;
        sfx.hoop(leg);
        puff(next.position);
        hooks.onHoop(leg, course.length);
        if (leg === course.length) { leg = -1; sfx.finale(); hooks.onFinish(clock); }
        lay();
      }
    },
    test: () => ({ bugs: at, course, leg, clock }),
  };
}
