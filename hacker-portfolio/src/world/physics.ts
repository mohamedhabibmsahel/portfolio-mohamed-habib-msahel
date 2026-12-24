/** Loose things: letters, crates, barrels, balls and cones the mascot can knock about. */
import * as CANNON from 'cannon-es';
import type { Object3D, Vector3 } from 'three';

const HALF: Record<string, number[]> = { Crate: [0.5, 0.5, 0.5], Cone: [0.29, 0.4, 0.29] };

export interface Loose { mesh: Object3D; kind: string; half?: number[]; at: number[]; turn: number }

export function createPhysics(boxes: number[][], radius: number, onKnock: (kind: string, force: number) => void) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.22;
  const LAND = 1, LOOSE = 2, HERO = 4;

  // A disc of ground rather than an endless plane, so things can fall into the sea.
  const ground = new CANNON.Body({ mass: 0, collisionFilterGroup: LAND });
  ground.addShape(new CANNON.Cylinder(radius, radius, 2, 48), new CANNON.Vec3(0, -0.93, 0));
  world.addBody(ground);
  for (const b of boxes) {
    if (b[1] > 1.6) continue; // everything loose stays in the street
    const body = new CANNON.Body({ mass: 0, collisionFilterGroup: LAND });
    body.addShape(new CANNON.Box(new CANNON.Vec3((b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2)));
    body.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
    world.addBody(body);
  }
  const hero = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, collisionFilterGroup: HERO, collisionFilterMask: LOOSE });
  hero.addShape(new CANNON.Sphere(0.62), new CANNON.Vec3(0, 0.62, 0));
  hero.addShape(new CANNON.Sphere(0.6), new CANNON.Vec3(0, 1.6, 0));
  hero.allowSleep = false;
  world.addBody(hero);

  const items: { body: CANNON.Body; loose: Loose }[] = [];
  let quiet = 0;
  function home(i: { body: CANNON.Body; loose: Loose }) {
    i.body.position.set(i.loose.at[0], i.loose.at[1], i.loose.at[2]);
    i.body.quaternion.setFromEuler(0, i.loose.turn, 0);
    i.body.velocity.setZero();
    i.body.angularVelocity.setZero();
    i.body.sleep();
  }

  return {
    add(l: Loose) {
      const body = new CANNON.Body({
        mass: l.kind === 'Ball' ? 1.2 : l.kind === 'Cone' ? 1.5 : 4,
        collisionFilterGroup: LOOSE, linearDamping: 0.12, angularDamping: l.kind === 'Ball' ? 0.25 : 0.2,
        allowSleep: true, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.6,
      });
      if (l.kind === 'Ball') body.addShape(new CANNON.Sphere(0.42));
      else if (l.kind === 'Barrel') body.addShape(new CANNON.Cylinder(0.45, 0.45, 1.2, 12));
      else body.addShape(new CANNON.Box(new CANNON.Vec3(...((l.half ?? HALF[l.kind]) as [number, number, number]))));
      body.addEventListener('collide', (e: { contact: CANNON.ContactEquation }) => {
        const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (v > 1.6 && quiet <= 0) { quiet = 0.07; onKnock(l.kind, Math.min(1, v / 9)); }
      });
      const item = { body, loose: l };
      home(item);
      items.push(item);
      world.addBody(body);
    },
    step(dt: number, at: Vector3, vel: Vector3) {
      quiet -= dt;
      hero.position.set(at.x, at.y, at.z);
      hero.velocity.set(vel.x * 1.1, Math.max(0, vel.y), vel.z * 1.1);
      for (const { body } of items) {
        if (body.sleepState === CANNON.Body.SLEEPING && Math.abs(body.position.x - at.x) < 2 && Math.abs(body.position.z - at.z) < 2 && Math.abs(body.position.y - at.y) < 3) body.wakeUp();
      }
      world.step(1 / 60, dt, 3);
      for (const i of items) {
        if (i.body.position.y < -4) home(i);
        i.loose.mesh.position.set(i.body.position.x, i.body.position.y, i.body.position.z);
        i.loose.mesh.quaternion.set(i.body.quaternion.x, i.body.quaternion.y, i.body.quaternion.z, i.body.quaternion.w);
      }
    },
    /** A shove outwards, for hard landings. */
    blast(at: Vector3, force: number) {
      for (const { body } of items) {
        const d = body.position.vsub(new CANNON.Vec3(at.x, at.y, at.z));
        const l = d.length();
        if (l > 4.5) continue;
        body.wakeUp();
        const k = (force * (1 - l / 4.5) * body.mass) / Math.max(0.6, l);
        body.applyImpulse(new CANNON.Vec3(d.x * k, 3.2 * force * body.mass * (1 - l / 4.5), d.z * k), new CANNON.Vec3(0, 0.2, 0));
      }
    },
    reset() { items.forEach(home); },
    moved: () => items.filter((i) => i.body.position.distanceTo(new CANNON.Vec3(...(i.loose.at as [number, number, number]))) > 0.6).length,
  };
}
