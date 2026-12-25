/**
 * Prop hunt: hidden players look like things of the map, with copies of the same things
 * all around, and the hunter has to guess which one is a person.
 */
import * as THREE from 'three';
import type { MapId } from './cast';

/** What a player can turn into on each map. The number is sent to the others, so only add at the end. At most ten. */
export const KINDS: Record<MapId, string[]> = {
  town: ['Crate', 'Barrel', 'Cone', 'Ball', 'Pot', 'Cactus', 'Basket', 'Stool'],
  moon: ['Crate', 'Barrel', 'Cone', 'Ball', 'Crystal', 'Rock', 'Tank', 'Antenna'],
  desk: ['Dice', 'Ball', 'Eraser', 'Duck', 'Mug', 'Battery', 'Paper'],
  reef: ['Crate', 'Barrel', 'Ball', 'Amphora', 'Coral', 'Stone', 'Chest'],
};
const COPIES = 5; // of each thing
const REACH = 5.5; // of the hunter's zap
/** Nobody comes closer to a thing than this, whether it is a person or not. */
export const NEAR = 1.15;

export interface Hit { key: string | null; at: THREE.Vector3 }

export function createHide(
  scene: THREE.Scene, kinds: string[],
  /** A model by its name, once the file with it has arrived. */
  model: (name: string) => THREE.Object3D | null,
  spot: (rnd: () => number, high: boolean) => THREE.Vector3,
) {
  const copies: { o: THREE.Object3D | null; kind: number; turn: number; at: THREE.Vector3; wobble: number }[] = [];
  let loose: THREE.Object3D[] = []; // the real things that lie about
  let mine: THREE.Object3D | null = null;
  let kind = -1;
  let hop = 0;
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#8ff3ff', fog: false }));
  bolt.visible = false;
  scene.add(bolt);
  let flash = 0;

  /** One of the things, standing on the ground. */
  function thing(i: number) {
    const m = model(kinds[i]);
    if (!m) return null;
    m.updateMatrixWorld(true);
    m.children[0].position.y -= new THREE.Box3().setFromObject(m).min.y;
    return m;
  }
  return {
    thing,
    loose(all: THREE.Object3D[]) { loose = all; },
    /** The same copies in the same places for everybody. Null takes them away. */
    lay(rnd: (() => number) | null) {
      for (const c of copies) if (c.o) scene.remove(c.o);
      copies.length = 0;
      if (!rnd) return;
      for (let i = 0; i < kinds.length * COPIES; i++) {
        let at = spot(rnd, false);
        for (let k = 0; k < 6 && copies.some((c) => c.at.distanceTo(at) < 2.6); k++) at = spot(rnd, false);
        copies.push({ o: null, kind: i % kinds.length, turn: rnd() * 6.28, at, wobble: 0 });
      }
    },
    /** Turn this player into something else, or back with false. */
    turn(on: boolean) {
      if (mine) scene.remove(mine);
      mine = null;
      if (!on) { kind = -1; return; }
      let next = Math.floor(Math.random() * kinds.length);
      if (next === kind) next = (next + 1) % kinds.length;
      kind = next;
    },
    kind: () => kind,
    /** What the hunter would hit now. A person and a thing are treated exactly alike. */
    aim(pos: THREE.Vector3, dir: THREE.Vector3, others: { key: string; pos: THREE.Vector3; prop: boolean }[]): Hit | null {
      let best: Hit | null = null, score = 99;
      const look = (at: THREE.Vector3, key: string | null) => {
        const dx = at.x - pos.x, dz = at.z - pos.z, d = Math.hypot(dx, dz);
        if (d > REACH || Math.abs(at.y - pos.y) > 3) return;
        const ahead = (dx * dir.x + dz * dir.z) / Math.max(0.1, d);
        if (ahead < 0.2 && d > 1.6) return;
        const s = d - ahead * 3;
        if (s < score) { score = s; best = { key, at }; }
      };
      for (const c of copies) look(c.at, null);
      for (const l of loose) look(l.position, null);
      for (const o of others) if (o.prop) look(o.pos, o.key);
      return best;
    },
    zap(from: THREE.Vector3, hit: Hit) {
      flash = 0.18;
      bolt.visible = true;
      bolt.position.copy(from).y += 1.5;
      bolt.lookAt(hit.at.x, hit.at.y + 0.5, hit.at.z);
      bolt.scale.set(1, 1, bolt.position.distanceTo(hit.at));
      const c = copies.find((x) => x.at === hit.at);
      if (c) c.wobble = 0.7;
    },
    aside(p: THREE.Vector3, out: THREE.Vector3) {
      for (const c of copies) {
        if (Math.abs(c.at.y - p.y) > 1.6) continue;
        const dx = p.x - c.at.x, dz = p.z - c.at.z, d = Math.max(0.02, Math.hypot(dx, dz));
        if (d >= NEAR) continue;
        out.x += (dx / d) * (NEAR - d);
        out.z += (dz / d) * (NEAR - d);
      }
    },
    update(dt: number, pos: THREE.Vector3, facing: number, speed: number) {
      if (flash > 0 && (flash -= dt) <= 0) bolt.visible = false;
      for (const c of copies) {
        if (!c.o) { // the file has only just arrived
          if (!(c.o = thing(c.kind))) continue;
          c.o.position.copy(c.at);
          c.o.rotation.y = c.turn;
          scene.add(c.o);
        }
        if (!c.wobble) continue;
        c.wobble = Math.max(0, c.wobble - dt);
        c.o.rotation.z = Math.sin(c.wobble * 40) * c.wobble * 0.3;
      }
      if (kind >= 0 && !mine && (mine = thing(kind))) scene.add(mine);
      if (!mine) return;
      hop += dt * speed * 1.2;
      mine.position.copy(pos).y += speed > 1 ? Math.abs(Math.sin(hop)) * 0.12 : 0;
      mine.rotation.y = facing;
    },
    test: () => ({ kind, copies: copies.map((c) => c.at.toArray()) }),
  };
}
