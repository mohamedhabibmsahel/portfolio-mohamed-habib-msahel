/** What moves on its own: traffic, boats, gulls and cats. */
import * as THREE from 'three';
import type { Scene } from './cast';
import { sfx } from './sfx';

export function createLife(scene: THREE.Scene, make: (name: string) => THREE.Object3D, cats: number[][], place: Scene) {
  const space = place === 'space', room = place === 'room', deep = place === 'deep';
  // ── traffic on the coast road ─────────────────────────────────────────────
  const cars = room ? [] : space ? [
    { o: make('Rover'), high: 2.4, r: 58.5, dir: 1, t: 1.2, max: 5.5, v: 5.5, long: 1.7, honk: 0 },
    { o: make('Rover'), high: 2.4, r: 58.5, dir: 1, t: 4.2, max: 6.5, v: 6.5, long: 1.7, honk: 0 },
    { o: make('Rover'), high: 2.4, r: 60.95, dir: -1, t: 2.6, max: 7.5, v: 7.5, long: 1.7, honk: 0 },
  ] : deep ? [ // submarines on patrol
    { o: make('Sub'), high: 2.95, r: 58.5, dir: 1, t: 1.2, max: 4.5, v: 4.5, long: 1.9, honk: 0 },
    { o: make('Sub'), high: 2.95, r: 58.5, dir: 1, t: 4.4, max: 5.5, v: 5.5, long: 1.9, honk: 0 },
    { o: make('Sub'), high: 2.95, r: 60.95, dir: -1, t: 2.6, max: 6.5, v: 6.5, long: 1.9, honk: 0 },
  ] : [
    { o: make('Truck'), high: 3, r: 58.5, dir: 1, t: 1.2, max: 6.5, v: 6.5, long: 2.9, honk: 0 },
    { o: make('Car'), high: 1.6, r: 58.5, dir: 1, t: 4.0, max: 7.5, v: 7.5, long: 2.1, honk: 0 },
    { o: make('Taxi'), high: 1.85, r: 60.95, dir: -1, t: 2.6, max: 9, v: 9, long: 2.1, honk: 0 },
    { o: make('Taxi'), high: 1.85, r: 60.95, dir: -1, t: 5.6, max: 8, v: 8, long: 2.1, honk: 0 },
  ];
  const beams = new THREE.MeshBasicMaterial({ color: '#ffca80', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: pool() });
  for (const c of cars) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2).rotateX(-Math.PI / 2), beams);
    b.position.set(c.long + 3.4, 0.09, 0);
    c.o.add(b);
    scene.add(c.o);
  }

  // ── boats ─────────────────────────────────────────────────────────────────
  type Boat = { o: THREE.Object3D; x: number; z: number; a: number; s: number; y?: number; r?: number; t?: number; v?: number };
  const boats: Boat[] = room ? [] : space ? [ // shuttles: one docked, two on their rounds
    { o: make('Shuttle'), x: -103.5, z: -9.4, y: -0.6, a: 0.1, s: 1.5 },
    { o: make('Shuttle'), x: 0, z: 0, y: 11, a: 0, s: 1.5, r: 88, t: 0.5, v: 0.05 }, { o: make('Shuttle'), x: 0, z: 0, y: 30, a: 0, s: 2.2, r: 140, t: 3.4, v: -0.035 },
  ] : deep ? [ // a submarine by the causeway, and whales further out
    { o: make('Sub'), x: -103, z: -9.2, y: -1.1, a: 0.1, s: 1.5 },
    { o: make('Whale'), x: 0, z: 0, y: 17, a: 0, s: 1.7, r: 92, t: 2.2, v: 0.03 }, { o: make('Whale'), x: 0, z: 0, y: 29, a: 0, s: 1.2, r: 80, t: 4.9, v: -0.04 },
  ] : [
    { o: make('Boat'), x: -78, z: 5.2, a: 0.06, s: 1.15 }, { o: make('Boat'), x: -89, z: -5.4, a: 3.2, s: 1 },
    { o: make('Boat'), x: -103, z: -8.6, a: 0.1, s: 1.25 },
    { o: make('Boat'), x: 0, z: 0, a: 0, s: 1.2, r: 92, t: 0.5, v: 0.02 }, { o: make('Sail'), x: 0, z: 0, a: 0, s: 1.8, r: 135, t: 3.4, v: 0.011 },
    { o: make('Sail'), x: 0, z: 0, a: 0, s: 2, r: 175, t: 4.6, v: -0.008 }, { o: make('Sail'), x: 0, z: 0, a: 0, s: 1.6, r: 120, t: 5.6, v: 0.012 },
  ];
  const docked: number[][] = [];
  for (const b of boats) {
    b.o.scale.setScalar(b.s);
    scene.add(b.o);
    if (b.r) continue;
    b.o.position.set(b.x, b.y ?? -2, b.z);
    b.o.rotation.y = b.a;
    docked.push(...shell(b.o));
  }

  // ── gulls ─────────────────────────────────────────────────────────────────
  const gulls = Array.from({ length: room ? 4 : space ? 5 : deep ? 7 : 11 }, (_, i) => { // satellites on the moon, paper planes over the desk, mantas in the sea
    const o = make(room ? 'Plane' : space ? 'Satellite' : deep ? 'Manta' : 'Gull');
    o.scale.setScalar(room ? 2.2 : deep ? 1.9 : 1.25);
    scene.add(o);
    const pier = !room && i % 3 === 0;
    return { o, l: o.getObjectByName('WingL')!, r: o.getObjectByName('WingR')!, cx: pier ? -92 : Math.sin(i * 5) * 26, cz: pier ? 0 : room ? 12 : Math.cos(i * 3) * 26, // clear of the monitor
      rad: 11 + ((i * 7) % 16), y: pier ? 10.5 + i * 0.5 : 23 + ((i * 5) % 9), v: (0.24 + (i % 4) * 0.05) * (deep ? 0.6 : 1) * (i % 2 ? 1 : -1), p: i * 2.3, up: 0 };
  });

  // ── fish, in schools that part when he swims at them ──────────────────────
  const schools = deep ? shoals(scene, make('Fish')) : null;

  const pets = cats.map(([x, y, z, turn], i) => {
    const o = make('Cat');
    o.position.set(x, y, z);
    o.scale.setScalar(1.35);
    scene.add(o);
    return { o, tail: o.getObjectByName('CatTail')!, turn, near: false, p: i };
  });

  return {
    /** Boxes round the boats that lie still. */
    docked,
    /** Returns the push a car or a boat gives the mascot, if one touches him. */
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
        if (want === 0 && c.honk < 0 && gap < 8 && at.y < 1.6 && Math.abs(lane - c.r) < 1.9) { c.honk = 4; if (deep) sfx.ping(); else sfx.honk(c.long > 2.5); }
        c.t += (c.dir * c.v * dt) / c.r;
        const s = Math.sin(c.t), k = Math.cos(c.t);
        c.o.position.set(k * c.r, 0.03 + Math.abs(Math.sin(now * 9 + c.t * 40)) * 0.012 * c.v * 0.3, s * c.r);
        c.o.rotation.y = c.dir > 0 ? Math.atan2(-k, -s) : Math.atan2(k, s);
        const dx = at.x - c.o.position.x, dz = at.z - c.o.position.z;
        const fx = Math.cos(c.o.rotation.y), fz = -Math.sin(c.o.rotation.y);
        const along = dx * fx + dz * fz, side = dx * -fz + dz * fx;
        if (at.y < c.high && Math.abs(along) < c.long + 0.45 && Math.abs(side) < 1.5) {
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
          // the ones under way push him aside
          const dx = at.x - b.x, dz = at.z - b.z, d = Math.hypot(dx, dz) || 1;
          if (d < (deep ? 4.4 : 2.9) * b.s && at.y + 2.2 > (b.y ?? -2) - (deep ? 1.8 * b.s : 0) && at.y < (b.y ?? -2) + (space || deep ? 3 : 7) * b.s) push = new THREE.Vector3(dx / d, 0, dz / d).multiplyScalar(9);
          b.a = b.v! > 0 ? Math.atan2(-Math.cos(b.t!), -Math.sin(b.t!)) : Math.atan2(Math.cos(b.t!), Math.sin(b.t!));
        }
        b.o.position.set(b.x, (b.y ?? -2.0) + Math.sin(now * 1.1 + b.x) * 0.13, b.z);
        b.o.rotation.set(Math.sin(now * 0.9 + b.x) * 0.05, b.a + Math.sin(now * 0.3 + b.z) * 0.03, Math.sin(now * 1.2 + b.x * 2) * 0.035);
      }
      for (const g of gulls) {
        const t = now * g.v + g.p;
        const flap = deep ? Math.sin(now * 2.2 + g.p) : space || room ? 0 : Math.max(0, Math.sin(now * 0.6 + g.p * 3)) * Math.sin(now * 9 + g.p);
        g.o.position.set(g.cx + Math.cos(t) * g.rad, g.y + Math.sin(t * 2.3) * 1.6, g.cz + Math.sin(t) * g.rad * 0.8);
        // they climb over him when he is in the way
        const close = Math.hypot(at.x - g.o.position.x, at.z - g.o.position.z) < 7 && Math.abs(at.y + 1 - g.o.position.y) < 5;
        g.up += ((close ? at.y + 6 - g.o.position.y : 0) - g.up) * (1 - Math.exp(-dt * (close ? 5 : 0.8)));
        g.o.position.y += g.up;
        g.o.rotation.set(0, g.v > 0 ? Math.atan2(-Math.cos(t), -Math.sin(t)) : Math.atan2(Math.cos(t), Math.sin(t)), 0);
        g.o.rotateX(g.v > 0 ? -0.35 : 0.35);
        g.l.rotation.x = -0.12 - flap * 0.6;
        g.r.rotation.x = 0.12 + flap * 0.6;
      }
      schools?.(dt, now, at);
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

/** Schools of fish on their rounds, clear of the houses: over the square and along the ring road. */
function shoals(scene: THREE.Scene, model: THREE.Object3D) {
  model.updateMatrixWorld(true);
  const part = model.getObjectByProperty('isMesh', true) as THREE.Mesh;
  const each = 26;
  const list = ['#ff8a4c', '#ffd45c', '#5fd0ff', '#ff7fae', '#b99bff', '#ffd45c', '#ff8a4c', '#5fd0ff'].map((color, i) => {
    const plaza = i < 3;
    return { color: new THREE.Color(color), r: plaza ? 11.5 : 58.5, y: plaza ? 5 + i * 3.4 : 7 + (i % 3) * 3.4, t: i * 2.1, v: (plaza ? 0.16 : 0.055) * (i % 2 ? -1 : 1) };
  });
  const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length * each);
  mesh.frustumCulled = false;
  const fish = list.flatMap((s, i) => Array.from({ length: each }, (_, k) => {
    mesh.setColorAt(i * each + k, s.color);
    return { s, a: (Math.random() - 0.5) * 6.5, r: (Math.random() - 0.5) * 2.6, y: (Math.random() - 0.5) * 2.2, p: Math.random() * 6.28, size: 0.8 + Math.random() * 0.7, off: new THREE.Vector3() };
  }));
  scene.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), away = new THREE.Vector3(), size = new THREE.Vector3();
  return (dt: number, now: number, at: THREE.Vector3) => {
    for (const s of list) s.t += s.v * dt;
    fish.forEach((f, i) => {
      const { s } = f, r = s.r + f.r + Math.sin(now * 0.5 + f.p) * 0.4, t = s.t + f.a / s.r;
      p.set(Math.cos(t) * r, s.y + f.y + Math.sin(now * 0.8 + f.p) * 0.35, Math.sin(t) * r);
      // never nearer to him than this, however fast he comes
      away.copy(p).add(f.off).sub(at); away.y -= 1.1;
      const d = away.length() || 1;
      if (d < 2.6) f.off.addScaledVector(away, (2.6 - d) / d);
      f.off.multiplyScalar(Math.exp(-dt * 0.9));
      p.add(f.off);
      e.set(0, (s.v > 0 ? Math.atan2(-Math.cos(t), -Math.sin(t)) : Math.atan2(Math.cos(t), Math.sin(t))) + Math.sin(now * 9 + f.p) * 0.22, 0);
      m.compose(p, q.setFromEuler(e), size.setScalar(f.size)).multiply(part.matrixWorld);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/** Small boxes round a still object, so that he can stand on it. */
function shell(o: THREE.Object3D, cell = 0.6) {
  o.updateMatrixWorld(true);
  const cells = new Map<string, THREE.Box3>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  o.traverse((m) => {
    if (!(m as THREE.Mesh).isMesh) return;
    const g = (m as THREE.Mesh).geometry, at = g.attributes.position, n = g.index ? g.index.count : at.count;
    const read = (v: THREE.Vector3, i: number) => v.fromBufferAttribute(at, g.index ? g.index.getX(i) : i).applyMatrix4(m.matrixWorld);
    for (let i = 0; i < n; i += 3) {
      read(a, i); read(b, i + 1); read(c, i + 2);
      const k = Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 0.3) || 1;
      for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) {
        p.copy(a).multiplyScalar(1 - (u + v) / k).addScaledVector(b, u / k).addScaledVector(c, v / k);
        const id = [p.x, p.y, p.z].map((q) => Math.floor(q / cell)).join();
        const had = cells.get(id);
        if (had) had.expandByPoint(p); else cells.set(id, new THREE.Box3(p.clone(), p.clone()));
      }
    }
  });
  return [...cells.values()].map((q) => [q.min.x, q.min.y, q.min.z, q.max.x, q.max.y, q.max.z]);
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
