/** What moves on its own: traffic, boats, gulls and cats. */
import * as THREE from 'three';
import { sfx } from './sfx';

export function createLife(scene: THREE.Scene, make: (name: string) => THREE.Object3D, cats: number[][]) {
  // ── traffic on the coast road ─────────────────────────────────────────────
  const cars = [
    { o: make('Truck'), r: 58.5, dir: 1, t: 1.2, max: 6.5, v: 6.5, long: 2.9, honk: 0 },
    { o: make('Car'), r: 58.5, dir: 1, t: 4.0, max: 7.5, v: 7.5, long: 2.1, honk: 0 },
    { o: make('Taxi'), r: 60.95, dir: -1, t: 2.6, max: 9, v: 9, long: 2.1, honk: 0 },
    { o: make('Taxi'), r: 60.95, dir: -1, t: 5.6, max: 8, v: 8, long: 2.1, honk: 0 },
  ];
  const beams = new THREE.MeshBasicMaterial({ color: '#ffca80', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: pool() });
  for (const c of cars) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2).rotateX(-Math.PI / 2), beams);
    b.position.set(c.long + 3.4, 0.09, 0);
    c.o.add(b);
    scene.add(c.o);
  }

  // ── boats ─────────────────────────────────────────────────────────────────
  const boats = [
    { o: make('Boat'), x: -78, z: 5.2, a: 0.06, s: 1.15 }, { o: make('Boat'), x: -89, z: -5.4, a: 3.2, s: 1 },
    { o: make('Boat'), x: -103, z: -8.6, a: 0.1, s: 1.25 },
    { o: make('Boat'), x: 0, z: 0, a: 0, s: 1.2, r: 92, t: 0.5, v: 0.02 }, { o: make('Sail'), x: 0, z: 0, a: 0, s: 1.8, r: 135, t: 3.4, v: 0.011 },
    { o: make('Sail'), x: 0, z: 0, a: 0, s: 2, r: 175, t: 4.6, v: -0.008 }, { o: make('Sail'), x: 0, z: 0, a: 0, s: 1.6, r: 120, t: 5.6, v: 0.012 },
  ];
  for (const b of boats) { b.o.scale.setScalar(b.s); scene.add(b.o); }

  // ── gulls ─────────────────────────────────────────────────────────────────
  const gulls = Array.from({ length: 11 }, (_, i) => {
    const o = make('Gull');
    o.scale.setScalar(1.25);
    scene.add(o);
    const pier = i % 3 === 0;
    return { o, l: o.getObjectByName('WingL')!, r: o.getObjectByName('WingR')!, cx: pier ? -92 : Math.sin(i * 5) * 26, cz: pier ? 0 : Math.cos(i * 3) * 26,
      rad: 11 + ((i * 7) % 16), y: pier ? 8 + i * 0.6 : 23 + ((i * 5) % 9), v: (0.24 + (i % 4) * 0.05) * (i % 2 ? 1 : -1), p: i * 2.3 };
  });

  const pets = cats.map(([x, y, z, turn], i) => {
    const o = make('Cat');
    o.position.set(x, y, z);
    o.scale.setScalar(1.35);
    scene.add(o);
    return { o, tail: o.getObjectByName('CatTail')!, turn, near: false, p: i };
  });

  return {
    /** Returns the push a car gives the mascot, if one touches him. */
    update(dt: number, now: number, night: number, at: THREE.Vector3): THREE.Vector3 | null {
      let push: THREE.Vector3 | null = null;
      beams.opacity = 0.05 + night * 0.5;
      const lane = Math.hypot(at.x, at.z);
      const where = Math.atan2(at.z, at.x);
      for (const c of cars) {
        // gap to whatever is ahead: the mascot, or the next car in the lane
        let gap = 99;
        const ahead = (t: number) => (((t - c.t) * c.dir) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) * c.r;
        if (at.y < 1.6 && Math.abs(lane - c.r) < 1.9) gap = ahead(where);
        for (const d of cars) if (d !== c && d.r === c.r) gap = Math.min(gap, ahead(d.t) - d.long);
        const want = gap < c.long + 2.4 ? 0 : gap < 13 ? c.max * 0.35 : c.max;
        c.v += (want - c.v) * (1 - Math.exp(-dt * (want < c.v ? 5 : 1.2)));
        c.honk -= dt;
        if (want === 0 && c.honk < 0 && gap < 8 && at.y < 1.6 && Math.abs(lane - c.r) < 1.9) { c.honk = 4; sfx.honk(c.long > 2.5); }
        c.t += (c.dir * c.v * dt) / c.r;
        const s = Math.sin(c.t), k = Math.cos(c.t);
        c.o.position.set(k * c.r, 0.03 + Math.abs(Math.sin(now * 9 + c.t * 40)) * 0.012 * c.v * 0.3, s * c.r);
        c.o.rotation.y = c.dir > 0 ? Math.atan2(-k, -s) : Math.atan2(k, s);
        const dx = at.x - c.o.position.x, dz = at.z - c.o.position.z;
        const fx = Math.cos(c.o.rotation.y), fz = -Math.sin(c.o.rotation.y);
        const along = dx * fx + dz * fz, side = dx * -fz + dz * fx;
        if (at.y < 2 && Math.abs(along) < c.long + 0.35 && Math.abs(side) < 1.35) {
          push = Math.abs(along) > c.long - 0.6
            ? new THREE.Vector3(fx, 0, fz).multiplyScalar(Math.sign(along) * (4 + c.v))
            : new THREE.Vector3(-fz, 0, fx).multiplyScalar((Math.sign(side) || 1) * 5);
        }
      }
      for (const b of boats) {
        if (b.r) {
          b.t! += b.v! * dt;
          b.x = Math.cos(b.t!) * b.r;
          b.z = Math.sin(b.t!) * b.r;
          b.a = b.v! > 0 ? Math.atan2(-Math.cos(b.t!), -Math.sin(b.t!)) : Math.atan2(Math.cos(b.t!), Math.sin(b.t!));
        }
        b.o.position.set(b.x, -2.0 + Math.sin(now * 1.1 + b.x) * 0.13, b.z);
        b.o.rotation.set(Math.sin(now * 0.9 + b.x) * 0.05, b.a + Math.sin(now * 0.3 + b.z) * 0.03, Math.sin(now * 1.2 + b.x * 2) * 0.035);
      }
      for (const g of gulls) {
        const t = now * g.v + g.p;
        const flap = Math.max(0, Math.sin(now * 0.6 + g.p * 3)) * Math.sin(now * 9 + g.p);
        g.o.position.set(g.cx + Math.cos(t) * g.rad, g.y + Math.sin(t * 2.3) * 1.6, g.cz + Math.sin(t) * g.rad * 0.8);
        g.o.rotation.set(0, g.v > 0 ? Math.atan2(-Math.cos(t), -Math.sin(t)) : Math.atan2(Math.cos(t), Math.sin(t)), 0);
        g.o.rotateX(g.v > 0 ? -0.35 : 0.35);
        g.l.rotation.x = -0.12 - flap * 0.6;
        g.r.rotation.x = 0.12 + flap * 0.6;
      }
      for (const c of pets) {
        const d = c.o.position.distanceTo(at);
        const near = d < 3.2;
        if (near && !c.near) sfx.meow();
        c.near = near;
        const want = near ? Math.atan2(-(at.z - c.o.position.z), at.x - c.o.position.x) : c.turn;
        c.o.rotation.y += Math.atan2(Math.sin(want - c.o.rotation.y), Math.cos(want - c.o.rotation.y)) * (1 - Math.exp(-6 * dt));
        c.tail.rotation.set(Math.sin(now * (near ? 5 : 1.6) + c.p) * 0.5, 0, 0);
        const breathe = 1 + Math.sin(now * 2 + c.p) * 0.012;
        c.o.scale.set(1.35, 1.35 * breathe, 1.35);
      }
      return push;
    },
  };
}

/** Headlight pool on the road. */
function pool() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(20, 32, 2, 50, 32, 66);
  r.addColorStop(0, '#fff');
  r.addColorStop(1, '#000');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 64);
  const f = g.createLinearGradient(0, 0, 0, 64);
  f.addColorStop(0, '#000'); f.addColorStop(0.4, '#0000'); f.addColorStop(0.6, '#0000'); f.addColorStop(1, '#000');
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 64);
  return new THREE.CanvasTexture(c);
}
