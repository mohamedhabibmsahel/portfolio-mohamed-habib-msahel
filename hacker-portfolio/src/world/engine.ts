/**
 * The 3D town behind the home page. Framework-free: it draws into a canvas,
 * reads input, and reports what happened through callbacks, so all text and
 * buttons stay in ordinary, accessible HTML (see components/world/World.tsx).
 *
 * The town, the mascot and everything that moves are built by the scripts in
 * /blender. The town's light is baked, so nothing here computes a shadow except
 * the soft disc under the mascot, which also shows the player where he'll land.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createDesk, type Screen } from './desk';
import { createFace, type Mood } from './face';
import { HEROES, MAPS, SKINS, type HeroId, type Layout, type MapId } from './cast';
import { createGames, type Game, type GameHooks } from './games';
import { createHide, KINDS } from './hide';
import { createHunt, type HuntHooks } from './hunt';
import letters from './letters.json';
import { createLife } from './life';
import { beamMaterial, bubbleMaterial, cardMaterial, cityMaterial, cutouts, detailMaterial, FX, glowMaterial, haloMaterial, mistMaterial, moteMaterial, propMaterial, seaMaterial, setNight, setScene, shaftMaterial, skyMaterial, U } from './materials';
import { createOthers, dance, MODE, REACTIONS, type Other } from './others';
import { createPhysics } from './physics';
import { CleanPass, RaysPass } from './rays';
import { sfx } from './sfx';

export type PlaceId = string;

export interface Hooks extends HuntHooks, GameHooks {
  onProgress(fraction: number): void;
  /** The first pictures have been drawn, so there is something to show. */
  onReady(): void;
  /** The graphics card gave up on this canvas; a new one is needed. */
  onLost(): void;
  /** The roof the mascot stands on, or null in the street or in the air. */
  onPlace(id: PlaceId | null): void;
  /** The roof the hook would reach now, and where its ring is on screen. */
  onTarget(target: { id: PlaceId; x: number; y: number } | null): void;
  /** A skill was picked up. */
  onSkill(index: number, total: number): void;
  /** Loose things have been moved, so there is something to put back. */
  onMess(messy: boolean): void;
}

export interface World {
  start(): void;
  /** Fly to a roof from anywhere. */
  travel(id: PlaceId): void;
  /** Fire the hook at the current target. */
  hook(): void;
  /** Joystick, each axis -1..1, y forward. */
  steer(x: number, y: number): void;
  jump(down: boolean): void;
  night(on: boolean): void;
  /**
   * The "How it's made" tour: show the town with only the first `step` techniques
   * switched on, from a good spot for the last of them. Null goes back to the game.
   */
  craft(step: number | null): void;
  /** Put everything that was knocked over back. */
  tidy(): void;
  /** A canvas to draw the little map on. */
  map(canvas: HTMLCanvasElement | null): void;
  /** The words for the monitor have changed. */
  reword(): void;
  /** Hide what was found on an earlier visit. */
  restore(skills: number[], bugs: number[]): void;
  /** Start the timed course from the first roof, or give it up. */
  run(on: boolean): void;
  /** Point at the nearest hidden bug for a while. */
  hint(): void;
  /** Swap the mascot, in the game or before it. */
  hero(id: HeroId): Promise<void>;
  /** The other players on this map, and where one of them is now. */
  players(list: Other[], me: string): void;
  moved(key: string, at: string): void;
  /** Where this player is and what they are doing, short enough to send five times a second. */
  here(): string;
  /** Raise an arm to the others. */
  wave(): void;
  dance(): void;
  /** Show one of the REACTIONS over his head. */
  react(i: number): void;
  /** Play a game, or stop. */
  play(game: Game | null): void;
  /** Tag and prop hunt: who chases, this player's own key, who takes part and who has been found. */
  chase(key: string | null, mine: string, players: string[], caught: string[]): void;
  /** Hide today's star here, or nothing. */
  daily(seed: number | null): void;
  dispose(): void;
}

/** `labels` holds the names of the other players. */
export interface Choice { map: MapId; layout: Layout; hero: HeroId; screen: Screen; labels: HTMLElement | null }

interface Place { id: string; land: number[]; ring: number[]; center: number[]; half: number[]; turn: number }

const SCALE = 1.3;
const BODY = 0.46; // collision half-width
const RING = 1.25; // how far the ring on his head reaches, with room for shutters and sills
const TALL = 2.2;
const RUN = 9.5;
const GLIDE = -3.2; // fall speed with the cape open
const CLIMB = 8.5; // the flamingo, while he beats his wings
const CEILING = 46;
const SWIM = 6.8; // upwards, with jump held
const SURFACE = 36; // how high a swimmer gets
const HOP = 9; // the chameleon's short jump through space
const WINDUP = 0.26; // seconds between the throw and the pull
const STEP = 1 / 120;
// Where the camera stands for each step of the tour, and what it looks at.
const SHOTS = [
  [46, 17, 50, 0, 6, 0], [16, 14, 23, -7, 1, -5], [10, 2.4, 18, -1, 0.4, 5], [-75, 0.2, 14, -66, -1, 6], [-19, 3, 47, -28, 3.4, 36],
  [-19.5, 1.4, 50, -25, 0.3, 43], [-84, 1.6, 19, -58, 4, -6], [-80, 3.2, 14, -68, -2, 6], [-74, 1, -8, -64, 0.2, -30], [40, 5, 30, -10, 9, -14], [3, 4.5, 27.5, -3, 6.5, -6],
];
const ROOFS: Record<string, string> = {
  home: '#d9643f', 'librairie-le-bosphore': '#e8705a', 'bosphore-statistics': '#2f9c95', 'bosphore-dispatching': '#f2b441', 'le-bosphore-rh': '#7a4b7d',
  'visites-equipe': '#1f6fb5', 'zebra-inventory-scanner': '#1d3557', 'pos-finance-backend': '#4e8b57', about: '#f2b441', contact: '#c92a24',
};

const v3 = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const turnTo = (a: number, b: number, k: number, dt: number) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * (1 - Math.exp(-k * dt));
};

export function createWorld(
  canvas: HTMLCanvasElement,
  assets: string,
  icons: Record<string, string>,
  skills: string[],
  hooks: Hooks,
  { map: mapId, layout, hero: firstHero, screen, labels }: Choice,
  lite = false,
): World {
  const spec = MAPS[mapId];
  const { gravity: GRAVITY, jump: JUMP } = spec;
  const space = spec.scene === 'space', room_ = spec.scene === 'room', deep = spec.scene === 'deep';
  const PLACES = layout.places as (Place & { icon?: { at: number[]; size: number } })[];
  const BOXES = layout.boxes as number[][]; // the large shapes, which also stop the camera
  const FIXED = [...BOXES, ...(layout.skin as number[][])]; // and every small thing he could pass through
  const MOVING: number[][] = []; // the desk's keyboard and mouse
  const near4 = new Map<number, number[][]>();
  /** The boxes within reach of a point, from a grid that fills as he explores. */
  const around = (x: number, z: number) => {
    const i = Math.floor(x / 4), j = Math.floor(z / 4), id = i * 4096 + j;
    let list = near4.get(id);
    if (!list) {
      const m = RING + 0.05, x0 = i * 4 - m, x1 = i * 4 + 4 + m, z0 = j * 4 - m, z1 = j * 4 + 4 + m;
      near4.set(id, (list = [...FIXED.filter((b) => b[3] > x0 && b[0] < x1 && b[5] > z0 && b[2] < z1), ...MOVING]));
    }
    return list;
  };
  const RADIUS = layout.radius;
  const HALF = layout.half;
  const LEDGE = room_ ? 1 : 0.65; // how high he steps up without jumping
  const BOTTOM = space ? -16 : room_ ? -26 : -2; // where a fall ends
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let sharp = lite ? 0.7 : 1; // lowered when frames run late
  let ratio = 1;

  setScene(spec.scene);
  const sunDir0 = U.sun.value.toArray();
  const scene = new THREE.Scene();
  const fog = new THREE.Fog(U.haze.value, deep ? 10 : 85, deep ? 190 : 380);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 900);

  // Bloom is for screens with a real graphics card; it is dropped if frames run late.
  let bloom: EffectComposer | null = null;
  let rays: RaysPass | null = null;
  let glare: UnrealBloomPass | null = null;
  if (!touch) {
    bloom = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    bloom.renderTarget1.samples = 0; // only the first pass, which draws into the second target, needs smooth edges
    bloom.addPass(new RenderPass(scene, camera));
    bloom.addPass(new CleanPass());
    rays = new RaysPass(camera, U.sun.value, () => FX[8] * (1 - night) * 0.42);
    bloom.addPass(rays);
    glare = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.65, 1.1);
    bloom.addPass(glare);
    bloom.addPass(new OutputPass());
  }

  const time = U.time;
  const sunDir = U.sun.value;
  let shafts = !lite;
  let glows = true;
  let stale = false; // the canvas has to change size before the next picture
  let night = 0;
  let nightWant = 0;
  setNight(0);
  FX.fill(1);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), skyMaterial());
  scene.add(sky);
  // The bay is a real mirror where the device can afford to draw the town twice.
  const sea = new Reflector(new THREE.CircleGeometry(590, 64), { textureWidth: 512, textureHeight: 512, clipBias: 0.002, multisample: 0 });
  const mirror = (sea.material as THREE.ShaderMaterial).uniforms.textureMatrix.value as THREE.Matrix4;
  (sea.material as THREE.Material).dispose();
  const water = seaMaterial(RADIUS, sea.getRenderTarget().texture, mirror);
  sea.material = water;
  sea.rotation.x = -Math.PI / 2;
  const reflect = sea.onBeforeRender;
  let mirrors = !touch && !lite && spec.scene === 'sea';
  sea.onBeforeRender = (...a) => {
    const on = (mirrors || step_ !== null) && FX[5] > 0.01;
    water.uniforms.mirrored.value = on ? 1 : 0;
    if (on) reflect.apply(sea, a);
  };
  sea.position.y = -2.1;
  if (spec.scene === 'sea') scene.add(sea);

  // Lights exist for the mascot and the props; the town carries its own light.
  const ambient = new THREE.HemisphereLight(deep ? '#a8f0f4' : '#c9c4ff', deep ? '#5f9aa0' : space ? '#a49bc4' : room_ ? '#c98f68' : '#e0a57c', 3.6);
  const key = new THREE.DirectionalLight(deep ? '#d9fff2' : space ? '#fff0dc' : '#ffc48f', 4.2);
  key.position.copy(sunDir).multiplyScalar(10).setY(6);
  const rim = new THREE.DirectionalLight('#a9bcff', 3.2);
  rim.position.set(6, 5, 8);
  const lantern = new THREE.PointLight(space || deep ? '#9fe4ff' : '#ffb765', 0, 13, 1.4); // moves to the nearest lamp
  scene.add(ambient, key, rim, lantern);
  const lampAt = layout.lamps.map(v3);

  const halos = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lampAt), haloMaterial());
  scene.add(halos);
  const motes = (() => {
    const n = calm ? 0 : 130;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? Math.random() * 6 : Math.random() * 44)), 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => Math.random()), 1));
    return new THREE.Points(g, deep ? bubbleMaterial() : moteMaterial());
  })();
  const mist = (() => {
    const n = calm || spec.scene !== 'sea' ? 0 : touch ? 220 : 520;
    const g = new THREE.BufferGeometry();
    const at: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = RADIUS + 1.6 + Math.random() * 2.6;
      at.push(Math.cos(a) * r, -2, Math.sin(a) * r);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => Math.random()), 1));
    return new THREE.Points(g, mistMaterial());
  })();
  const RISE = 30;
  const vents = (() => {
    const at = (layout.vents ?? []).flatMap((v) => Array.from({ length: touch ? 26 : 48 }, () => v));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([x, y, z]) => { const a = Math.random() * 6.28, r = Math.random() * 0.8; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }), 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(at.map(() => Math.random()), 1));
    const m = new THREE.Points(g, bubbleMaterial(RISE));
    m.frustumCulled = false;
    m.renderOrder = 3;
    return m;
  })();
  if (deep) {
    scene.add(vents);
    // sunbeams coming down through the water, wider towards the sea bed
    const n = 16, p: number[] = [], uv: number[] = [], seed: number[] = [], index: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, r = 9 + 46 * Math.sqrt(i / n), t = a * 1.7, w = 2.5 + (i % 4);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, cx = Math.cos(t), cz = Math.sin(t);
      const [sx, , sz] = sunDir0.map((q) => (q / sunDir0[1]) * 44);
      p.push(x - cx * w * 1.5, 0, z - cz * w * 1.5, x + cx * w * 1.5, 0, z + cz * w * 1.5, x + sx + cx * w, 44, z + sz + cz * w, x + sx - cx * w, 44, z + sz - cz * w);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      seed.push(i, i, i, i);
      index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
    g.setIndex(index);
    const m = new THREE.Mesh(g, shaftMaterial());
    m.renderOrder = 2;
    scene.add(m);
  }
  mist.renderOrder = 3;
  motes.frustumCulled = halos.frustumCulled = mist.frustumCulled = false;
  scene.add(motes, mist);

  // Grass, ferns and poppies, planted where city.py found free ground.
  const plants = (() => {
    const g = new THREE.InstancedBufferGeometry();
    const p: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i < 3; i++) {
      const c = Math.cos(i * 1.047) * 0.5, s = Math.sin(i * 1.047) * 0.5;
      p.push(-c, -0.02, -s, c, -0.02, s, c, 0.85, s, -c, 0.85, -s);
      uv.push(0.01, 0, 0.99, 0, 0.99, 1, 0.01, 1);
      index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array((layout.grass as number[][]).flat()), 4));
    g.instanceCount = layout.grass.length;
    const m = new THREE.Mesh(g, cardMaterial(cutouts()));
    m.frustumCulled = false;
    return m;
  })();
  if (layout.grass.length) scene.add(plants);

  const beam = new THREE.Group();
  for (const s of [0, Math.PI]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(5.5, 80, 40, 1, true).translate(0, -40, 0).rotateZ(Math.PI / 2 + 0.05), beamMaterial());
    cone.rotation.y = s;
    beam.add(cone);
  }
  beam.position.set(0, 21.9, 0);
  if (!room_) scene.add(beam);

  // ── mascot ────────────────────────────────────────────────────────────────
  const hero = new THREE.Group();
  hero.scale.setScalar(SCALE);
  scene.add(hero);
  interface Body {
    id: HeroId;
    model: THREE.Object3D;
    part: Record<string, THREE.Object3D>;
    cape: { rest: Float32Array; pos: THREE.BufferAttribute }[];
    shiny: THREE.MeshStandardMaterial[];
  }
  let who = HEROES[firstHero];
  let part: Body['part'] = {};
  let cape: Body['cape'] = [];
  let shiny: Body['shiny'] = [];
  const bodies: Partial<Record<HeroId, Body>> = {};
  let env: THREE.Texture | null = null;
  const face = createFace();
  let skin = 0; // which of SKINS the chameleon wears

  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: { a: { value: 0.5 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 p; uniform float a; void main(){ gl_FragColor = vec4(.10, .05, .16, a * smoothstep(1., .25, length(p))); }',
    }),
  );
  scene.add(blob);

  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffc93a', fog: false }),
  );
  rope.visible = false;
  scene.add(rope);
  // The ring from his helmet is the grapple: thrown, caught on a mast, called back.
  const thrown = new THREE.Group();
  thrown.visible = false;
  thrown.scale.setScalar(SCALE);
  scene.add(thrown);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.07, 8, 40),
    new THREE.MeshBasicMaterial({ color: '#ffe3b0', fog: false, transparent: true }),
  );
  halo.visible = false;
  scene.add(halo);

  // Dust puffs, one small pool reused.
  const dust = Array.from({ length: 14 }, () => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: deep ? '#c9f7ff' : '#f3dcc0', transparent: true }));
    m.visible = false;
    scene.add(m);
    return { m, v: new THREE.Vector3(), life: 0 };
  });
  let puffAt = 0;
  function puff(n: number, spread: number) {
    for (let i = 0; i < n; i++) {
      const d = dust[puffAt++ % dust.length];
      const a = Math.random() * Math.PI * 2;
      d.m.position.copy(pos).add(new THREE.Vector3(Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3));
      d.v.set(Math.cos(a) * spread, (deep ? 2.5 : 0.8) + Math.random(), Math.sin(a) * spread);
      d.life = 1;
      d.m.visible = true;
    }
  }

  // Sparks and an opening ring, where the chameleon leaves and where he arrives.
  const sparks = Array.from({ length: calm ? 0 : 44 }, () => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.visible = false;
    scene.add(m);
    return { m, v: new THREE.Vector3(), life: 0 };
  });
  const flashes = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.visible = false;
    scene.add(m);
    return { m, life: 0 };
  });
  let sparkAt = 0;
  function burst(at: THREE.Vector3, color: string) {
    for (let i = 0; i < sparks.length / 2; i++) {
      const s = sparks[sparkAt++ % sparks.length];
      const a = Math.random() * Math.PI * 2, u = Math.random();
      s.m.position.set(at.x + Math.cos(a) * 0.45, at.y + 0.2 + u * 2, at.z + Math.sin(a) * 0.45);
      s.v.set(Math.cos(a) * (1 + Math.random() * 4), (Math.random() - 0.2) * 4, Math.sin(a) * (1 + Math.random() * 4));
      s.m.material.color.set(color);
      s.life = 1;
    }
    const f = flashes.sort((a, b) => a.life - b.life)[0];
    f.m.position.set(at.x, at.y + 1.1, at.z);
    f.m.material.color.set(color);
    f.life = 1;
  }

  // ── loading ───────────────────────────────────────────────────────────────
  const manager = new THREE.LoadingManager();
  const sizes: Record<string, [number, number]> = {};
  const report = () => {
    const all = Object.values(sizes);
    const total = all.reduce((s, x) => s + x[1], 0);
    if (total) hooks.onProgress(Math.min(0.99, all.reduce((s, x) => s + x[0], 0) / total));
  };
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const textures = new THREE.TextureLoader(manager);
  const load = (file: string, guess: number) => {
    sizes[file] = [0, guess];
    return new Promise<THREE.Group>((ok, no) =>
      loader.load(`${assets}/${file}`, (g) => { sizes[file][0] = sizes[file][1]; report(); ok(g.scene); }, (e) => {
        sizes[file][1] = Math.max(e.total || guess, e.loaded);
        sizes[file][0] = e.loaded;
        report();
      }, no));
  };

  // what players can hide as; most of it is fetched when somebody plays a prop hunt
  let disguise: (name: string) => THREE.Object3D | null = () => null;
  let costumes: THREE.Object3D | null = null;
  let wardrobe: Promise<void> | null = null;
  const lying: THREE.Object3D[] = [];
  let ready = false;
  let warm = 0; // pictures still to draw before the town is shown
  let life: ReturnType<typeof createLife> | null = null;
  let physics: ReturnType<typeof createPhysics> | null = null;
  let desk: ReturnType<typeof createDesk> | null = null;
  const tokens: { o: THREE.Object3D; got: number }[] = [];
  let dead = false;
  Promise.all([
    load(spec.model, 4_150_000),
    load('props.glb', 84_000),
    load(who.model, 330_000),
    textures.loadAsync(`${assets}/${spec.day}`),
    textures.loadAsync(`${assets}/${spec.lamps}`),
    spec.extra ? load(spec.extra, 20_000) : null,
  ]).then(async ([city, props, mascot, dusk, lamps, extra]) => {
    if (dead) return;
    for (const t of [dusk, lamps]) {
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
    }
    const looks: Record<string, THREE.Material> = { City: cityMaterial(dusk, lamps), Detail: detailMaterial(), Glow: glowMaterial() };
    city.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = looks[o.name] ?? looks.City;
    });
    scene.add(city);

    // ── props ──
    const plain = propMaterial();
    if (extra) props.add(...extra.children.slice());
    props.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = o.name.endsWith('Glow') ? looks.Glow : plain;
    });
    // Compressed models carry their scale on the node, so each copy gets a clean parent.
    const make = (name: string) => {
      const g = new THREE.Group();
      g.add(props.getObjectByName(name)!.clone());
      return g;
    };
    disguise = (name) => {
      const own = props.getObjectByName(name) ?? costumes?.getObjectByName(name);
      if (!own) {
        wardrobe ??= loader.loadAsync(`${assets}/disguises.glb`).then(({ scene: all }) => {
          all.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = o.name.endsWith('Glow') ? looks.Glow : plain; });
          costumes = all;
        }).catch((e) => { console.warn(e); setTimeout(() => { wardrobe = null; }, 5000); });
        return null;
      }
      const g = new THREE.Group();
      g.add(own.clone());
      return g;
    };
    life = createLife(scene, make, layout.cats as number[][], spec.scene);
    for (const [x, y, z] of layout.cats as number[][]) FIXED.push([x - 0.45, y, z - 0.45, x + 0.45, y + 1, z + 0.45]);
    FIXED.push(...life.docked);
    near4.clear();
    physics = createPhysics(FIXED, RADIUS, HALF, GRAVITY * 0.6, (kind, force) => {
      sfx.knock(kind, force);
      if (playing && force > 0.25) face.feel('angry', 1.1, time.value);
    });
    if (room_) {
      desk = createDesk(scene, layout as Required<Layout>, MOVING, make, icons, screen, (id) => {
        pinned = id;
        if (id) { visited.add(id); sfx.arrive(); face.feel('happy', 2.2, time.value); }
        place = id;
        hooks.onPlace(id);
      });
      near4.clear();
    } else for (const l of letters) {
      const mesh = make(l.node);
      scene.add(mesh);
      physics.add({ mesh, kind: 'Letter', half: l.half, at: l.at, turn: 0 });
    }
    for (const [kind, x, y, z, turn] of layout.loose as [string, number, number, number, number][]) {
      const mesh = make(kind);
      scene.add(mesh);
      lying.push(mesh);
      physics.add({ mesh, kind, at: [x, y + 0.08, z], turn });
    }
    layout.tokens.slice(0, skills.length).forEach((at, i) => {
      const o = make('Token');
      const face = new THREE.MeshBasicMaterial({ map: label(skills[i]) });
      for (const s of [0, Math.PI]) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.57, 32), face);
        m.rotation.y = s;
        m.translateZ(0.062);
        o.add(m);
      }
      o.position.copy(v3(at));
      scene.add(o);
      tokens.push({ o, got: 0 });
    });

    const room = new THREE.PMREMGenerator(renderer);
    env = room.fromScene(new RoomEnvironment(), 0.03).texture;
    room.dispose();
    dress(firstHero, mascot);

    for (const p of PLACES) {
      if (!p.icon || !icons[p.id]) continue;
      textures.load(icons[p.id], (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        const q = new THREE.Mesh(new THREE.PlaneGeometry(p.icon!.size, p.icon!.size), new THREE.MeshBasicMaterial({ map: t }));
        q.position.copy(v3(p.icon!.at));
        q.rotation.y = THREE.MathUtils.degToRad(p.turn);
        q.translateZ(0.02);
        scene.add(q);
      });
    }
    // Shaders are built before the town is shown; otherwise the page would sit
    // on an empty canvas while the graphics card compiles them.
    renderer.setRenderTarget(bloom ? bloom.renderTarget2 : null);
    const built = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await built;
    if (dead) return;
    ready = true;
    warm = 3;
  }).catch((e) => { if (!dead) { console.error(e); hooks.onProgress(-1); } });

  /** Puts a freshly loaded, or already known, mascot on stage. */
  function dress(id: HeroId, model?: THREE.Object3D) {
    const b = (bodies[id] ??= (() => {
      const b: Body = { id, model: model!, part: {}, cape: [], shiny: [] };
      b.model.traverse((o) => {
        b.part[o.name] ??= o;
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (!m?.emissive || b.shiny.includes(m)) return;
        m.emissiveIntensity = Math.min(m.emissiveIntensity, 1.1);
        m.color.multiplyScalar(HEROES[id].shade);
        m.envMap = env;
        b.shiny.push(m);
      });
      b.part.Cape?.traverse((o) => { // two sides, black and blue
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const attr = m.geometry.attributes.position as THREE.BufferAttribute;
        b.cape.push({ rest: Float32Array.from(attr.array), pos: attr });
        m.frustumCulled = false;
      });
      b.part.Face?.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).material = face.material; o.renderOrder = 2; } });
      if (b.part.Ring) {
        const loose = b.part.Ring.clone();
        loose.position.set(0, 0, 0);
        thrown.add(loose);
      }
      return b;
    })());
    hero.clear();
    hero.add(b.model);
    who = HEROES[id];
    girth = who.girth ?? RING;
    cling = 0;
    ({ part, cape, shiny } = b);
    if (id === 'chameleon') paint(1);
  }
  /** Moves the chameleon's colours towards the skin he wears now. */
  const tint = new THREE.Color();
  function paint(k: number) {
    for (const m of shiny) {
      const i = ['Skin', 'Skin2', 'Glow'].indexOf(m.name);
      if (i < 0) continue;
      m.color.lerp(tint.set(SKINS[skin][i]).multiplyScalar(who.shade), k);
      if (i === 2) m.emissive.lerp(tint.set(SKINS[skin][2]), k);
    }
  }

  const others = createOthers(scene, labels, (id) => loader.loadAsync(`${assets}/${HEROES[id].model}`).then((g) => g.scene), () => env, face.material, SCALE,
    (i) => hide.thing(i), (at) => { burst(at, '#ffe48a'); });

  const hunt = createHunt(scene, mapId, (at) => { burst(at, '#ffcf5c'); face.feel('happy', 2, time.value); }, {
    ...hooks,
    onFinish: (s) => {
      if (games.kind() === 'race') { games.done(); hooks.onGameOver('race', Math.round(s * 10)); }
      hooks.onFinish(s);
    },
  });

  // ── state ─────────────────────────────────────────────────────────────────
  const home = v3(PLACES[0].land);
  const pos = home.clone();
  const vel = new THREE.Vector3();
  let facing = Math.PI; // towards the town
  let grounded = true;
  let coyote = 0;
  let playing = false;
  let place: string | null = null;
  let pinned: string | null = null; // opened on the monitor, from the keyboard or the mouse
  let target: Place | null = null;
  let squash = 0;
  let stride = 0;
  let airTime = 0;
  let spare = true; // the second jump in the air
  let step_: number | null = null; // the step of the tour on show
  const shot = { p: new THREE.Vector3(), look: new THREE.Vector3() };
  let opening = calm ? 0 : 1; // 1..0, the camera coming down from the sky
  const leave = { p: new THREE.Vector3(), q: new THREE.Quaternion(), t: 0 }; // blend from the opening shot into play
  let mess = false;
  let onWood = false;
  // On the way to a roof. A `hop` is the chameleon's short jump, which ends in the air.
  let swing: { from: THREE.Vector3; to: THREE.Vector3; ring: THREE.Vector3; t: number; dur: number; lift: number; side?: number; id: string; hop?: boolean; warp?: boolean } | null = null;
  let throwing = 0;
  const visited = new Set<string>();
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  let jumpHeld = false;
  let jumpAsk = 0;

  let yaw = 0; // camera, 0 looks north into town
  let pitch = 0.3;
  let dist = 11;
  let lastLook = -9;
  const look = pos.clone();
  let turnBy = 0; // seconds left of turning to show the next roof
  let girth = RING;
  let dancing = 0;
  let said = ''; // the last reaction, with a count so that the same one can be sent twice
  let sayFor = 0;
  let waving = 0; // seconds left of greeting the others
  let mode: number = MODE.ground; // for the others
  let cling = 0; // seconds left of holding on to a wall
  let near = 11; // camera distance after walls are taken into account

  // ── collisions: boxes against an upright box, one axis at a time ──────────
  const hits = (x: number, y: number, z: number) => {
    for (const b of around(x, z)) {
      if (x + BODY > b[0] && x - BODY < b[3] && y + TALL > b[1] && y < b[4] && z + BODY > b[2] && z - BODY < b[5]) return b;
    }
    return null;
  };
  const inTown = (x: number, z: number) => (HALF ? Math.abs(x) < HALF[0] + 0.2 && Math.abs(z) < HALF[1] + 0.2 : x * x + z * z < (RADIUS + 1) ** 2);
  const floorAt = (x: number, y: number, z: number) => {
    let f = inTown(x, z) ? 0.1 : BOTTOM - 0.1;
    for (const b of around(x, z)) {
      if (x + BODY > b[0] && x - BODY < b[3] && z + BODY > b[2] && z - BODY < b[5] && b[4] <= y + 0.3 && b[4] > f) f = b[4];
    }
    return f;
  };

  // The lighthouse is round, and its step only just wide enough for him.
  const towerWall = (y: number) => 3.4 - Math.max(0, y - 1) * 0.072;
  /** How far the nearest wall at head height is, up to his girth. */
  function room(x: number, y: number, z: number) {
    const r = Math.hypot(x, z);
    let d = !room_ && y < 17 && r > 1 ? Math.min(girth, r - towerWall(y) + 0.27) : girth;
    for (const b of around(x, z)) {
      if (y + 1.05 > b[4] || y + 2.3 < b[1] || (!room_ && r < 6 && b[4] === 19)) continue;
      const dx = x - Math.min(b[3], Math.max(b[0], x));
      const dz = z - Math.min(b[5], Math.max(b[2], z));
      if (Math.abs(dx) < d && Math.abs(dz) < d) d = Math.min(d, Math.hypot(dx, dz));
    }
    return d;
  }

  // The ring is wider than his body, so walls beside his head ease him away.
  function clear(dt: number) {
    let px = 0, pz = 0;
    const r = Math.hypot(pos.x, pos.z);
    const wall = towerWall(pos.y) + girth - 0.27;
    if (!room_ && pos.y < 17 && r < wall && r > 1) { px = (pos.x / r) * (wall - r); pz = (pos.z / r) * (wall - r); }
    for (const b of around(pos.x, pos.z)) {
      if (pos.y + 1.05 > b[4] || pos.y + 2.3 < b[1]) continue;
      const dx = pos.x - Math.min(b[3], Math.max(b[0], pos.x));
      const dz = pos.z - Math.min(b[5], Math.max(b[2], pos.z));
      const d = Math.hypot(dx, dz);
      if (!room_ && r < 6 && b[4] === 19) continue;
      if (d >= girth || d < 1e-4) continue;
      const k = (girth - d) / d;
      if (Math.abs(dx * k) > Math.abs(px)) px = dx * k;
      if (Math.abs(dz * k) > Math.abs(pz)) pz = dz * k;
    }
    const l = Math.hypot(px, pz);
    if (l < 1e-4) return;
    const into = (vel.x * px + vel.z * pz) / l;
    if (into < 0) { vel.x -= (into * px) / l; vel.z -= (into * pz) / l; }
    const k = Math.min(1, dt * 30);
    if (!hits(pos.x + px * k, pos.y + 0.02, pos.z)) pos.x += px * k;
    if (!hits(pos.x, pos.y + 0.02, pos.z + pz * k)) pos.z += pz * k;
  }

  /** A flat, free place somewhere on the map: low, or on top of something. */
  function spot(rnd: () => number, high: boolean) {
    const w = HALF ? HALF[0] * 0.9 : RADIUS * 0.8, d = HALF ? HALF[1] * 0.9 : RADIUS * 0.8;
    for (let i = 0; i < 400; i++) {
      const x = (rnd() * 2 - 1) * w, z = (rnd() * 2 - 1) * d;
      if (!HALF && (x * x + z * z > w * w || x * x + z * z < 36)) continue;
      const top = high ? 13 : 1.1, y = floorAt(x, top, z);
      if (high ? y < 2.6 : y > 1.1) continue;
      if (hits(x, y + 0.05, z) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => Math.abs(floorAt(x + a * 0.9, y + 0.1, z + b * 0.9) - y) > 0.05 || hits(x + a * 0.9, y + 0.05, z + b * 0.9))) continue;
      return new THREE.Vector3(x, y, z);
    }
    return v3(PLACES[0].land);
  }
  const hide = createHide(scene, KINDS[mapId], (name) => disguise(name), spot);
  hide.loose(lying);
  const games = createGames(scene, spot, hide, burst, {
    ...hooks,
    onGameOver: (kind, n) => { hunt.run(false); hooks.onGameOver(kind, n); },
    onDaily: () => { face.feel('happy', 3, time.value); hooks.onDaily(); },
  });
  const ahead = new THREE.Vector3();
  let starting = false; // a race waits for its start
  const mine = document.createElement('bdi'); // this player's own reactions
  mine.className = 'is-me';
  mine.hidden = true;
  labels?.append(mine);
  function bubble(dt: number) {
    sayFor = Math.max(0, sayFor - dt);
    mine.hidden = !sayFor;
    if (!sayFor) return;
    proj.copy(pos).y += 3.5;
    proj.project(camera);
    mine.style.transform = `translate(-50%,-100%) translate(${((proj.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - proj.y) / 2 * innerHeight).toFixed(1)}px)`;
  }

  /** Two mascots never stand in each other: whoever is too close is eased aside. */
  function makeWay(dt: number) {
    const by = tmp.set(0, 0, 0);
    if (!games.hidden()) others.aside(pos, by); // a thing does not make way
    hide.aside(pos, by);
    const k = 1 - Math.exp(-12 * dt);
    const x = by.x * k, z = by.z * k;
    if (x && !hits(pos.x + x, pos.y + 0.02, pos.z)) pos.x += x;
    if (z && !hits(pos.x, pos.y + 0.02, pos.z + z)) pos.z += z;
  }

  function step(dt: number) {
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + stick.y;
    const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x;
    const len = Math.hypot(f, r);
    const k = playing && step_ === null && !games.frozen() && len > 0.12 ? (Math.min(1, len) / len) * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.45 : 1) : 0;
    const pace = RUN * (who.power === 'leap' ? 1.15 : 1) * games.pace();
    const wx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * k * pace;
    const wz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * k * pace;
    const wings = who.power === 'wings' && !grounded;
    const grip = grounded ? 13 : deep ? 2.6 : wings ? 3 : 4.5;
    // in the water they all swim, the octopus best of all
    const push = grounded ? 1 : deep ? (who.power === 'climb' ? 1.45 : who.power === 'wings' ? 1.25 : 1.1) : wings ? 1.55 : 1;
    vel.x = damp(vel.x, wx * push, grip, dt);
    vel.z = damp(vel.z, wz * push, grip, dt);
    if (k) facing = turnTo(facing, Math.atan2(wx, wz), 13, dt);

    coyote = grounded ? 0.12 : coyote - dt;
    jumpAsk = games.frozen() ? 0 : jumpAsk - dt;
    if (jumpAsk > 0 && coyote > 0) {
      vel.y = JUMP * (desk?.spring(pos) ? 1.3 : 1) * (who.power === 'leap' ? 1.5 : 1);
      if (who.power === 'leap') sfx.boing();
      grounded = false;
      coyote = jumpAsk = 0;
      squash = -0.5;
      puff(5, 1.6);
      sfx.jump();
    } else if (jumpAsk > 0 && cling > 0) { // off the wall, backwards and up
      vel.set(-Math.sin(facing) * 11, JUMP, -Math.cos(facing) * 11);
      facing += Math.PI;
      jumpAsk = cling = 0;
      spare = true;
      puff(6, 2);
      sfx.jump();
    } else if (jumpAsk > 0 && spare && !grounded && !wings && !(deep && who.power !== 'warp')) {
      spare = false;
      jumpAsk = 0;
      if (who.power === 'warp' && hop()) return;
      if (deep) return;
      vel.y = JUMP * 0.88;
      squash = -0.7;
      puff(7, 2.2);
      sfx.flap();
    }
    if (deep) {
      const lifted = layout.vents!.some((v) => (pos.x - v[0]) ** 2 + (pos.z - v[2]) ** 2 < 4 && pos.y < RISE - 2);
      const up = pos.y > SURFACE ? -1 : lifted ? 14 : jumpHeld ? (who.power === 'wings' ? CLIMB : SWIM) : -2.6;
      vel.y = damp(vel.y, up, vel.y > up ? 1.8 : 3.2, dt);
    } else if (wings && jumpHeld && vel.y < CLIMB) vel.y = damp(vel.y, pos.y > CEILING ? 0 : CLIMB, 4, dt);
    else vel.y -= GRAVITY * dt * (vel.y > 0 && !jumpHeld ? 1.7 : 1);
    if (cling > 0) { // up while he pushes against it, and slowly down when he lets go
      vel.y = damp(vel.y, k ? 7.5 : -0.6, 14, dt);
      cling -= dt;
    }
    if ((jumpHeld || wings) && who.power !== 'leap' && !deep && vel.y < GLIDE) vel.y = damp(vel.y, GLIDE, 9, dt);
    vel.y = Math.max(vel.y, -40);

    const go = { x: vel.x * dt, z: vel.z * dt };
    if (grounded) desk?.ride(pos, go);
    if (who.power === 'climb' && k) { // his head meets the wall first, so that is where he takes hold
      const gap = room(pos.x, pos.y, pos.z), l = Math.hypot(wx, wz);
      if (gap < girth + 0.06 && room(pos.x + (wx / l) * 0.12, pos.y, pos.z + (wz / l) * 0.12) < gap - 0.05) { cling = 0.2; spare = true; }
    }
    // low ledges are stepped over instead of stopping him
    for (const a of ['x', 'z'] as const) {
      const next = pos[a] + go[a];
      const x = a === 'x' ? next : pos.x;
      const z = a === 'z' ? next : pos.z;
      const b = hits(x, pos.y + 0.02, z);
      const gap = room(x, pos.y, z);
      const tight = !b && gap < girth - 0.25 && gap < room(pos.x, pos.y, pos.z) - 1e-4;
      if (who.power === 'climb' && k && (tight || (b && b[4] - pos.y > LEDGE && b[1] < pos.y + 1.9)) && Math.abs(go[a]) > 0.0005) { cling = 0.2; spare = true; }
      if (tight) vel[a] = 0; // too narrow for the ring
      else if (!b) pos[a] = next;
      else if (grounded && b[4] - pos.y < LEDGE && !hits(x, b[4] + 0.02, z)) { pos[a] = next; pos.y = b[4]; }
      else vel[a] = 0;
    }
    clear(dt);
    const ny = pos.y + vel.y * dt;
    const f0 = floorAt(pos.x, pos.y, pos.z);
    if (vel.y <= 0 && ny <= f0) {
      if (!grounded && airTime > 0.25) {
        squash = Math.min(1, -vel.y / 22);
        if (vel.y < -13) physics?.blast(pos, 1.6);
        puff(vel.y < -8 ? 8 : 4, 2.4);
        sfx.land(squash);
      }
      pos.y = f0;
      vel.y = 0;
      grounded = spare = true;
    } else {
      const head = vel.y > 0 && hits(pos.x, ny, pos.z);
      if (head) { vel.y = cling > 0 ? -2.5 : 0; cling = 0; } else pos.y = ny; // under a ledge he lets go, or he would hang there
      if (grounded && pos.y - f0 > 0.12) grounded = false;
    }
    if (deep) current();
    const far = Math.hypot(pos.x, pos.z);
    if (far > 150) { pos.x *= 150 / far; pos.z *= 150 / far; }
    if (pos.y <= BOTTOM) { // the sea, or space: back to the last roof, no penalty
      if (space || room_) sfx.warp(); else sfx.splash();
      const back = v3(((pinned ? null : PLACES.find((p) => p.id === place)) ?? nearest()).land);
      pos.copy(back).y += 5;
      vel.set(0, 0, 0);
      grounded = false;
    }
  }

  /** Under the sea a current keeps him over the city and its causeway. */
  function current() {
    const r = Math.hypot(pos.x, pos.z), edge = RADIUS + 0.4;
    if (r <= edge) return;
    let x = (pos.x / r) * edge, z = (pos.z / r) * edge;
    for (const [x0, x1, w] of [[-98.6, -60, 2.5], [-108.6, -98, 5.7]]) { // the causeway, and the platform at its end
      const px = Math.min(x1, Math.max(x0, pos.x)), pz = Math.min(w, Math.max(-w, pos.z));
      if (Math.hypot(px - pos.x, pz - pos.z) < Math.hypot(x - pos.x, z - pos.z)) { x = px; z = pz; }
    }
    if (Math.abs(x - pos.x) > 1e-6) vel.x *= 0.9;
    if (Math.abs(z - pos.z) > 1e-6) vel.z *= 0.9;
    pos.x = x;
    pos.z = z;
  }

  function nearest() {
    return PLACES.reduce((a, b) => (v3(a.land).distanceTo(pos) < v3(b.land).distanceTo(pos) ? a : b));
  }

  /** The flight between two roofs: up first, across, then down on to the roof. */
  function arc(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, lift: number, side: number, t: number) {
    const e = t * t * (3 - 2 * t);
    out.lerpVectors(from, to, e);
    if (side) {
      const d = Math.hypot(to.x - from.x, to.z - from.z) || 1, k = (Math.sin(e * Math.PI) * side) / d;
      out.x -= (to.z - from.z) * k;
      out.z += (to.x - from.x) * k;
    }
    out.y += (1 - (2 * e - 1) ** 4) * lift;
    return e;
  }

  /** The next skin, and a flash of the old one. */
  function vanish(at: THREE.Vector3) {
    burst(at, SKINS[skin][2]);
    skin = (skin + 1) % SKINS.length;
    sfx.warp();
  }

  /** The chameleon's short jump: ahead of him, through whatever is in between. */
  function hop() {
    const dx = Math.sin(facing), dz = Math.cos(facing);
    for (let d = HOP; d > 2.5; d -= 0.5) {
      const x = pos.x + dx * d, z = pos.z + dz * d;
      for (const y of [pos.y, pos.y + 1.5]) {
        if (hits(x, y + 0.02, z) || room(x, y, z) < girth - 0.25) continue;
        const to = new THREE.Vector3(x, y, z);
        swing = { from: pos.clone(), to, ring: to, t: 0, dur: 0.26, lift: 0, id: '', hop: true, warp: true };
        vanish(pos);
        return true;
      }
    }
    return false;
  }

  /** Crosses to a roof. `sure` gets there even when there is no way through the air. */
  function fly(p: Place, sure = false) {
    if (swing) return;
    const to = v3(p.land);
    const from = pos.clone();
    const d = from.distanceTo(to);
    const warp = () => {
      swing = { from, to, ring: v3(p.ring), t: 0, dur: 0.5, lift: 0, id: p.id, warp: true };
      facing = Math.atan2(to.x - from.x, to.z - from.z);
      grounded = false;
      vanish(from);
    };
    if (who.power === 'warp') return warp();
    // as low as possible, but above the signs and roofs on the way
    const least = Math.max(2.5, d * 0.12) + Math.max(0, to.y - from.y) * 0.1;
    const q = new THREE.Vector3();
    /** How much of a flight would go through something, giving up at `most`. */
    const blocked = (up: number, out: number, most: number) => {
      let n = 0;
      for (let t = 0.01; t < 0.99 && n < most; t += 0.007) {
        const e = arc(q, from, to, up, out, t);
        // the first metre may be tight for his head, but never for his body
        if (hits(q.x, q.y + 0.01, q.z) || (e > 0.01 && e < 0.99 && room(q.x, q.y, q.z) < girth - 0.4)) n++;
      }
      return n;
    };
    let lift = least, side = 0, worst = 99;
    search: for (const out of [0, 3, -3, 6, -6, 10, -10, 18, -18, 30, -30]) {
      for (let k = -2; k < 48; k += k < 16 ? 1 : 5) {
        const up = Math.max(0.8, least + k * 0.75);
        if (k < 0 && out === 0) continue; // the low road only when the high one fails
        const n = blocked(up, out, worst);
        if (n < worst) { worst = n; lift = up; side = out; }
        if (!n) break search;
      }
    }
    if (worst && sure) return warp();
    if (worst) { // shut in on every side: he has to step out first
      face.feel('angry', 1.1, time.value);
      sfx.knock('Crate', 0.5);
      return;
    }
    swing = {
      from, to, ring: v3(p.ring), t: who.power === 'ring' ? -WINDUP / Math.max(0.7, d / 26) : 0, id: p.id,
      dur: who.power === 'wings' ? Math.min(3, Math.max(1, d / 19)) : Math.min(1.9, Math.max(0.7, d / 26)),
      lift, side,
    };
    facing = Math.atan2(to.x - from.x, to.z - from.z);
    grounded = false;
    if (who.power === 'ring') { throwing = 1; sfx.hook(); } else sfx.flap();
  }

  const tmp = new THREE.Vector3();
  function flying(dt: number) {
    const s = swing!;
    s.t += dt / s.dur;
    const t = Math.max(0, Math.min(1, s.t));
    if (s.warp) {
      if (t >= 0.5 && !pos.equals(s.to)) { pos.copy(s.to); burst(pos, SKINS[skin][2]); }
      if (s.t < 1) return;
      if (s.hop) { swing = null; vel.set(Math.sin(facing) * RUN, 2, Math.cos(facing) * RUN); return; }
    } else arc(pos, s.from, s.to, s.lift, s.side ?? 0, t);
    facing = turnTo(facing, Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z), 14, dt);
    if (s.t >= 1) {
      pos.copy(s.to);
      vel.set(Math.sin(facing) * 2, -2, Math.cos(facing) * 2);
      swing = null;
      squash = 0.8;
      puff(9, 2.8);
      sfx.land(0.8);
      grounded = spare = true;
      turnBy = 1.6;
      physics?.blast(pos, 1.2);
    }
  }

  // ── the hook's target: nearest to the middle of the view, within reach ────
  const reach = () => who.reach * spec.far;
  function aim() {
    let best: Place | null = null;
    let score = 0.45;
    const dir = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    for (const p of PLACES) {
      if (p.id === place && !pinned) continue;
      tmp.set(p.land[0] - pos.x, 0, p.land[2] - pos.z);
      const d = tmp.length();
      if (d > reach()) continue;
      const s = tmp.normalize().dot(dir) - (d / reach()) * 0.25;
      if (s > score) { score = s; best = p; }
    }
    return best;
  }

  // ── pose ──────────────────────────────────────────────────────────────────
  const set = (n: string, x: number, y = 0, z = 0, k = 1) => {
    const o = part[n];
    if (!o) return;
    o.rotation.x += (x - o.rotation.x) * k;
    o.rotation.y += (y - o.rotation.y) * k;
    o.rotation.z += (z - o.rotation.z) * k;
  };
  let foot = 1;
  let beat = 0; // of the wings
  let lean = 0;
  function pose(dt: number, now: number) {
    const speed = Math.hypot(vel.x, vel.z);
    const run = grounded && !swing ? Math.min(1, speed / RUN) : 0;
    stride += dt * (4 + speed * 1.25);
    const s = Math.sin(stride);
    if (run > 0.4 && Math.sign(s) !== foot) {
      foot = Math.sign(s);
      sfx.step(onWood);
      if (speed > 11) puff(1, 0.7);
    }
    const k = 1 - Math.exp(-16 * dt);
    const gliding = !deep && !grounded && !swing && jumpHeld && vel.y < 0 && who.power !== 'leap' && cling <= 0;
    const wings = who.power === 'wings' && (swing || !grounded);
    const swim = deep && !grounded && !swing && cling <= 0 && !wings;
    if (wings) {
      const up = swing || (jumpHeld && vel.y < CLIMB + 1) ? 1 : 0;
      const old = Math.floor(beat);
      beat += dt * (up ? 2.7 : 0.55);
      if (up && Math.floor(beat) !== old) sfx.wing();
      const z = 1.42 + Math.sin(beat * Math.PI * 2) * (up ? 0.72 : 0.1);
      const fast = 1 - Math.exp(-30 * dt);
      set('ArmL', 0, 0, z, fast); set('ArmR', 0, 0, -z, fast);
      set('LegL', 0.95, 0, 0, k); set('LegR', 0.8, 0, 0, k);
      set('Head', -0.35, 0, 0, k);
    } else if (swing) {
      set('LegL', 0.7, 0, 0, k); set('LegR', 0.25, 0, 0, k);
      set('ArmL', 0.7, 0, 0.35, k); set('ArmR', -2.5, 0, 0, k);
      set('Head', -0.2, 0, 0, k);
    } else if (cling > 0) { // hand over hand
      const c = Math.sin(pos.y * 2.6);
      set('ArmL', -2.3 - c * 0.5, 0, 0.35, k); set('ArmR', -2.3 + c * 0.5, 0, -0.35, k);
      set('LegL', -0.5 + c * 0.45, 0, 0.3, k); set('LegR', -0.5 - c * 0.45, 0, -0.3, k);
      set('Head', -0.3, 0, 0, k);
    } else if (swim) { // a breaststroke, with kicking legs
      const old = Math.floor(beat);
      beat += dt * (0.5 + Math.min(1, speed / RUN) * 0.7 + (jumpHeld ? 0.4 : 0));
      if (Math.floor(beat) !== old && playing) { sfx.stroke(); if (!calm && old % 3 === 0) { puff(2, 0.5); sfx.bubble(); } }
      const c = Math.sin(beat * Math.PI * 2), l = Math.sin(now * (5 + speed * 0.7));
      set('ArmL', -1.5 + c * 0.7, 0, 0.75 + c * 0.55, k); set('ArmR', -1.5 + c * 0.7, 0, -0.75 - c * 0.55, k);
      set('LegL', 0.35 + l * 0.45, 0, 0.1, k); set('LegR', 0.35 - l * 0.45, 0, -0.1, k);
      set('Head', -Math.min(0.5, speed * 0.05), 0, 0, k);
    } else if (!grounded) {
      set('LegL', vel.y > 0 ? -0.7 : 0.2, 0, 0, k); set('LegR', vel.y > 0 ? 0.35 : -0.15, 0, 0, k);
      set('ArmL', gliding ? 0.15 : -0.5, 0, gliding ? 1.35 : 0.6, k); set('ArmR', gliding ? 0.15 : -0.5, 0, gliding ? -1.35 : -0.6, k);
      set('Head', 0.1, 0, 0, k);
    } else {
      set('LegL', s * 0.95 * run, 0, 0, k); set('LegR', -s * 0.95 * run, 0, 0, k);
      const wave = waving > 0 || (!playing && Math.sin(now * 0.9) > 0.2);
      if (wave) {
        const [from, to] = who.wave;
        const at = (i: number) => THREE.MathUtils.lerp(from[i], to[i], 0.5 + Math.sin(now * 9) * 0.6);
        set('ArmL', at(0), at(1), at(2), k * 0.6);
      } else set('ArmL', -s * 0.85 * run, 0, 0.1, k);
      set('ArmR', s * 0.85 * run - throwing * 1.5, 0, -0.1, k);
      set('Head', Math.sin(now * 1.4) * 0.03, run ? 0 : Math.sin(now * 0.55) * 0.35, face.mood() === 'curious' ? 0.16 : 0, k);
    }
    throwing = Math.max(0, throwing - dt * 2);
    waving = Math.max(0, waving - dt);
    if (dancing && (speed > 1.5 || !grounded || swing)) dancing = 0;
    dancing = Math.max(0, dancing - dt);
    mode = dancing ? MODE.dance : wings ? MODE.wings : swing ? MODE.ride : cling > 0 ? MODE.climb : swim ? MODE.swim : gliding ? MODE.glide : !grounded ? MODE.air : waving ? MODE.wave : MODE.ground;

    squash = damp(squash, 0, 9, dt);
    hero.scale.set(SCALE * (1 + squash * 0.18), SCALE * (1 - squash * 0.26), SCALE * (1 + squash * 0.18));
    if (swing && who.power === 'warp') { // drawn out into a thread, gone, and back again
      const e = Math.min(1, Math.abs(swing.t - 0.5) * 2.2) ** 2;
      hero.scale.set(SCALE * e, SCALE * (1 + (1 - e) * 1.2), SCALE * e);
    }
    hero.visible = hero.scale.x > 0.03 && !games.hidden();
    hero.position.copy(pos);
    hero.position.y += run * Math.abs(Math.cos(stride)) * 0.09 - (desk?.sink() ?? 0);
    // a somersault on the longer flights, turning about his middle
    const far = swing && who.power === 'ring' && swing.dur > 0.8 && !calm ? THREE.MathUtils.smootherstep(swing.t, 0.3, 0.82) * Math.PI * 2 : 0;
    lean = damp(lean, swim ? Math.min(0.42, speed * 0.045) : 0, 5, dt); // stretched out in the water
    hero.rotation.set(far + lean, facing, 0, 'YXZ');
    if (far || lean > 0.01) {
      tmp.set(0, 1.25, 0).applyEuler(hero.rotation);
      hero.position.sub(tmp).y += 1.25;
    }
    if (dancing) dance((n, x, y, z) => set(n, x, y, z, k), hero, part, pos, facing, now);
    else if (part.Body) part.Body.rotation.x = damp(part.Body.rotation.x, wings ? Math.min(0.8, 0.25 + speed * 0.035 + (swing ? 0.4 : 0)) : swing ? 0.55 : swim ? Math.min(0.75, speed * 0.075) : gliding ? 0.5 : run * 0.17, 10, dt);

    const push = swing ? 1.25 : gliding ? 1.0 : Math.min(0.85, speed * 0.06 + Math.max(0, -vel.y) * 0.04);
    for (const { rest, pos: p } of cape) {
      for (let i = 0; i < p.count; i++) {
        const x = rest[i * 3];
        const y = rest[i * 3 + 1];
        const t = Math.min(1, Math.max(0, -y / 0.6));
        const a = push * t * 0.95 + Math.sin(now * (4 + push * 7) - t * 4 + x * 5) * t * (0.03 + push * 0.07);
        p.setXYZ(i, x * (1 + (gliding ? 0.75 * t : 0)), y * Math.cos(a), rest[i * 3 + 2] + y * Math.sin(a));
      }
      p.needsUpdate = true;
    }

    // eyes that are modelled rather than drawn: they blink, and the chameleon's look about on their own
    const shut = (now % 3.7) < 0.13 ? 0.1 : 1;
    for (const [i, n] of ['EyeL', 'EyeR'].entries()) {
      const e = part[n];
      if (!e) continue;
      e.userData.tall ??= e.scale.y; // compressed models carry a scale of their own
      e.scale.y = damp(e.scale.y, shut * e.userData.tall, 40, dt);
      if (who.power !== 'warp') continue;
      const t = Math.floor(now * 0.8 + i * 0.4);
      const h = Math.sin((t + i * 7) * 12.9) * 0.5;
      e.rotation.y = damp(e.rotation.y, run ? 0 : h * 0.9, 12, dt);
      e.rotation.x = damp(e.rotation.x, run ? 0 : Math.cos(t * 7.7 + i) * 0.3, 12, dt);
    }
    if (part.Tail) part.Tail.rotation.set(Math.sin(now * 2.1) * 0.06 - run * 0.12, Math.sin(now * (1.6 + run * 5)) * (0.16 + run * 0.1), 0);
    if (who.power === 'warp') paint(1 - Math.exp(-7 * dt));

    // moods
    still = speed > 0.5 || !grounded || !playing ? now : still;
    if (playing && now - still > 3.5) facing = turnTo(facing, yaw + 0.3, 5, dt); // left alone, he turns to look at you
    let rest: Mood = 'neutral';
    if (!grounded && !swing && !gliding && vel.y < -13) rest = 'scared';
    else if (target && tokens.some((k) => !k.got && k.o.position.distanceToSquared(pos) < 36)) rest = 'curious';
    else if (now - still > 5) rest = Math.floor((now - still) / 5) % 2 ? 'curious' : 'neutral';
    else if (!playing) rest = Math.sin(now * 0.9) > 0.55 ? 'happy' : 'neutral';
    face.update(now, rest, run ? 0 : Math.sin(now * 0.7) * 0.8, vel.y > 4 ? -0.6 : vel.y < -6 ? 0.8 : 0);
  }
  let still = 0;

  // ── camera ────────────────────────────────────────────────────────────────
  const want = new THREE.Vector3();
  let baseFov = 50;
  let kick = 0;
  let lift = 0; // looking up over his head at the monitor
  function film(dt: number, now: number) {
    if (!playing) {
      // Opening shot: low and close, so the mascot is the first thing seen.
      const a = calm ? -0.4 : -0.4 + Math.sin(now * 0.22) * 0.1;
      const wide = innerWidth / innerHeight > 1;
      const d = wide ? 6.4 : 9;
      look.set(pos.x - (wide ? 1.7 * Math.cos(a) : 0), pos.y + (wide ? 1.75 : -0.1), pos.z - (wide ? 1.7 * Math.sin(a) : 0));
      camera.position.set(pos.x - Math.sin(a) * d, pos.y + 1.5, pos.z + Math.cos(a) * d);
      if (opening > 0) {
        opening = Math.max(0, opening - dt / 3.6);
        const e = THREE.MathUtils.smootherstep(opening, 0, 1);
        want.set(Math.sin(e * 2.2 - 0.5) * 95, 46, Math.cos(e * 2.2 - 0.5) * 95);
        camera.position.lerp(want, e);
        look.lerp(want.set(0, 6, 0), Math.min(1, e * 1.4));
      }
      camera.lookAt(look);
      facing = turnTo(facing, -a - 0.2, 4, dt); // turned to face the visitor
      yaw = a * 0.4;
      return;
    }
    if (step_ !== null) { // the tour: glide between its viewpoints, never quite still
      const s = SHOTS[step_];
      const k = calm ? 1 : 1 - Math.exp(-2.4 * dt);
      shot.p.lerp(want.set(s[0], s[1], s[2]), k);
      shot.look.lerp(want.set(s[3], s[4], s[5]), k);
      camera.position.copy(shot.p);
      if (!calm) camera.position.x += Math.sin(now * 0.35) * 0.35;
      camera.lookAt(shot.look);
      camera.fov = baseFov;
      // what it looks at sits in the space the card leaves free
      const tall = innerWidth < 760;
      camera.setViewOffset(innerWidth, innerHeight, tall ? 0 : -innerWidth * 0.12, tall ? innerHeight * 0.17 : 0, innerWidth, innerHeight);
      return;
    }
    if (camera.view?.enabled) camera.clearViewOffset();
    const speed = Math.hypot(vel.x, vel.z);
    const work = desk && !swing && desk.busy(pos) ? 1 : 0; // at the keys or the mouse, with the monitor in view
    lift = damp(lift, work, 2.2, dt);
    if (work) {
      if (now - lastLook > 1.2) { yaw = turnTo(yaw, desk!.face(pos), 2, dt); pitch = damp(pitch, 0.23, 1.5, dt); }
    } else if (now - lastLook > 1.2 && (speed > 2 || swing)) {
      const back = facing + Math.PI;
      const turn = Math.abs(Math.atan2(Math.sin(back - yaw), Math.cos(back - yaw)));
      // ease in behind him, but not while he runs at the camera
      if (turn < 2.4 || swing) yaw = turnTo(yaw, back, swing ? 3 : 1.1, dt);
      pitch = damp(pitch, swing ? 0.3 : 0.34, 1.5, dt);
    }
    // After landing with nothing in view, look round to the next roof.
    if (work) turnBy = 0;
    if (turnBy > 0) {
      turnBy -= dt;
      if (now - lastLook < 1.2 || speed > 2.5 && turnBy < 1.2) turnBy = 0;
      else if (!target) {
        const next = PLACES.filter((p) => p.id !== place && !visited.has(p.id)).concat(PLACES)
          .find((p) => p.id !== place && Math.hypot(p.land[0] - pos.x, p.land[2] - pos.z) < reach());
        if (next) yaw = turnTo(yaw, Math.atan2(pos.x - next.land[0], pos.z - next.land[2]), 2.5, dt);
        turnBy = Math.max(turnBy, 0.1);
      }
    }
    const narrow = innerWidth < innerHeight ? 1.25 : 1;
    dist = damp(dist, (swing ? 13.5 : work ? 17 : 10.5) * narrow, 3, dt);
    look.x = damp(look.x, pos.x, 14, dt);
    look.y = damp(look.y, pos.y + 1.9, swing ? 10 : 7, dt);
    look.z = damp(look.z, pos.z, 14, dt);
    want.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    // pull in when a wall is in the way
    let d = dist;
    for (let i = 1; i <= 14; i++) {
      const t = (dist * i) / 14;
      const x = look.x + want.x * t, y = look.y + want.y * t, z = look.z + want.z * t;
      if (y < 0.5 || BOXES.some((b) => x > b[0] - 0.3 && x < b[3] + 0.3 && y > b[1] && y < b[4] + 0.25 && z > b[2] - 0.3 && z < b[5] + 0.3)) {
        d = Math.max(2.4, t - dist / 14);
        break;
      }
    }
    near = d < near ? damp(near, d, 18, dt) : damp(near, d, 3, dt);
    camera.position.copy(look).addScaledVector(want, near);
    camera.lookAt(tmp.copy(look).setY(look.y + lift * near * 0.22));
    if (leave.t > 0) {
      leave.t = Math.max(0, leave.t - dt / 1.1);
      const e = THREE.MathUtils.smootherstep(leave.t, 0, 1);
      camera.position.lerp(leave.p, e);
      camera.quaternion.slerp(leave.q, e);
    }
    const wide = swing && !calm ? 9 : Math.max(0, speed - 10) * 0.9;
    kick = damp(kick, wide, 4, dt);
    camera.fov = baseFov + kick;
    camera.updateProjectionMatrix();
  }

  // ── frame ─────────────────────────────────────────────────────────────────
  let last = performance.now();
  let slow = -90; // late frames in a row; the first ones do not count
  // What a slow device gives up, one at a time. The canvas is never emptied for it.
  const savings = [
    () => { mirrors = false; },
    () => { sharp *= 0.8; stale = true; },
    () => { shafts = false; },
    () => { sharp *= 0.8; stale = true; },
    () => { glows = false; },
    () => { sharp *= 0.8; stale = true; },
  ].slice(touch || lite ? 1 : 0);
  let bank = 0;
  let raf = 0;
  const proj = new THREE.Vector3();
  function tick(t: number) {
    raf = requestAnimationFrame(tick);
    const real = (t - last) / 1000;
    last = t;
    if (!ready || document.hidden) return;
    update(warm ? 0 : Math.min(0.05, real)); // the opening shot waits until it can be seen
    draw();
    // a slow device gets fewer pixels rather than fewer frames
    slow = real > 0.026 && real < 0.2 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 50 && savings.length) { slow = -60; savings.shift()!(); }
    if (warm && !--warm) { hooks.onProgress(1); hooks.onReady(); }
  }
  const draw = () => {
    if (stale) resize(); // changing its size empties a canvas, so it is redrawn at once
    if (bloom) bloom.render(); else renderer.render(scene, camera);
  };
  function update(dt: number) {
    time.value += dt;
    const now = time.value;
    if (night !== nightWant) {
      night = Math.abs(nightWant - night) < 0.004 ? nightWant : damp(night, nightWant, 1.8, dt);
      setNight(night);
    }
    for (let i = 0; i < FX.length; i++) {
      const on = step_ === null || i < step_ ? 1 : 0;
      if (FX[i] !== on) FX[i] = calm || Math.abs(on - FX[i]) < 0.004 ? on : damp(FX[i], on, 3.2, dt);
    }
    if (rays) rays.enabled = (shafts || step_ !== null) && FX[8] > 0.01 && night < 0.98;
    if (glare) { glare.strength = 0.3 * FX[9]; glare.enabled = (glows || step_ !== null) && FX[9] > 0.01; }
    plants.visible = FX[4] > 0.01;
    mist.visible = motes.visible = FX[7] > 0.01;
    const shove = life?.update(dt, now, night, pos);
    if (shove && playing && !swing) {
      vel.set(shove.x, 7, shove.z);
      grounded = false;
      face.feel('shocked', 1.6, now);
      sfx.land(0.9);
    }
    physics?.step(dt, pos, vel);
    if (playing && physics && Math.floor(now * 2) !== Math.floor((now - dt) * 2)) {
      const m = physics.moved() > 0;
      if (m !== mess) { mess = m; hooks.onMess(m); }
    }
    beam.rotation.y = now * 0.32;
    (motes.material as THREE.ShaderMaterial).uniforms.at.value.copy(pos);
    hunt.update(dt, now, pos, playing && step_ === null);
    tokens.forEach((k, i) => {
      if (k.got >= 1) return;
      k.o.rotation.y = now * 1.5 + i;
      if (!k.got) {
        k.o.position.y = layout.tokens[i][1] + 0.3 + Math.sin(now * 2 + i) * 0.13;
        if (playing && k.o.position.distanceTo(tmp.copy(pos).setY(pos.y + 1.1)) < 1.75) {
          k.got = 0.01;
          const n = tokens.filter((x) => x.got).length;
          if (n === tokens.length) sfx.finale(); else sfx.token();
          puff(10, 3);
          face.feel('happy', 2.5, now);
          hooks.onSkill(i, n);
        }
      } else { // spins up and away
        k.got = Math.min(1, k.got + dt * 1.8);
        k.o.position.y += dt * 3.5;
        k.o.rotation.y = now * 14;
        k.o.scale.setScalar(1 - k.got ** 3);
        k.o.visible = k.got < 1;
      }
    });
    // the mascot and the props dim with the town, and warm up beside a lamp
    for (const m of shiny) m.envMapIntensity = 0.24 - night * 0.1;
    others.light(0.24 - night * 0.1);
    ambient.intensity = 3.6 - night * 2.1;
    key.intensity = 4.2 * (1 - night) ** 1.5;
    rim.intensity = 3.2 + night * 0.6;
    let best = Infinity;
    for (const l of lampAt) { const d = l.distanceToSquared(pos); if (d < best) { best = d; tmp.copy(l); } }
    lantern.position.lerp(tmp, 1 - Math.exp(-5 * dt));
    lantern.intensity = night * 60;

    if (swing) flying(dt);
    else {
      bank += dt;
      while (bank >= STEP) { step(STEP); bank -= STEP; }
    }
    others.update(dt, now, camera);
    games.update(dt, now, pos, playing && step_ === null, others.list(), camera.getWorldDirection(ahead).setY(0).normalize());
    hide.update(dt, pos, facing, Math.hypot(vel.x, vel.z));
    if (starting && games.kind() === 'race' && !games.frozen()) { starting = false; hunt.run(true, true); }
    bubble(dt);
    if (playing && !swing) makeWay(dt);
    desk?.update(dt, now, pos, grounded && !swing);
    airTime = grounded ? 0 : airTime + dt;
    pose(dt, now);
    film(dt, now);
    sky.position.copy(camera.position);

    const on = grounded && !swing
      ? PLACES.find((p) => Math.abs(pos.x - p.center[0]) <= p.half[0] && Math.abs(pos.z - p.center[2]) <= p.half[1] && pos.y > p.center[1] - 0.5) ?? null
      : null;
    if (playing && on && (on.id !== place || pinned)) { place = on.id; pinned = null; desk?.show(on.id === 'home' ? null : on.id); if (!visited.has(on.id)) face.feel('happy', 2.2, now); visited.add(on.id); hooks.onPlace(place); if (on.id !== 'home') sfx.arrive(); }
    if (playing && !on && grounded && place && !(pinned && desk?.busy(pos))) { place = pinned = null; desk?.show(null); hooks.onPlace(null); }

    target = playing && !swing && step_ === null && !games.frozen() && !games.hidden() && !games.aimed() ? aim() : null;
    if (target) {
      proj.fromArray(target.ring);
      halo.visible = true;
      halo.position.copy(proj);
      halo.quaternion.copy(camera.quaternion);
      halo.scale.setScalar(1 + (calm ? 0 : Math.sin(now * 5) * 0.08));
      proj.y += 1.6;
      proj.project(camera);
      hooks.onTarget({ id: target.id, x: (proj.x * 0.5 + 0.5) * innerWidth, y: (-proj.y * 0.5 + 0.5) * innerHeight });
    } else {
      const hit = games.aimed(); // the hunter's
      halo.visible = !!hit;
      if (hit) {
        halo.position.copy(hit.at).y += 0.7;
        halo.quaternion.copy(camera.quaternion);
        halo.scale.setScalar(1);
      }
      hooks.onTarget(null);
    }

    onWood = deep ? false : room_ ? pos.y < 0.2 : !space && pos.x < -65 && pos.y < 1;
    drawMap(now);
    const f = floorAt(pos.x, pos.y, pos.z);
    const gap = pos.y - f;
    blob.position.set(pos.x, f + 0.09, pos.z);
    blob.scale.setScalar(0.85 + Math.min(1, gap * 0.05));
    (blob.material as THREE.ShaderMaterial).uniforms.a.value = 0.6 / (1 + gap * 0.09);

    rope.visible = false;
    const ringing = who.power === 'ring' && !swing?.warp ? swing : null;
    thrown.visible = !!ringing;
    if (part.Ring) part.Ring.visible = !swing;
    if (ringing) {
      const swing = ringing;
      // out in the short wind-up, caught while he flies, home again at the end
      const out = Math.min(1, (swing.t * swing.dur + WINDUP) / WINDUP);
      const back = Math.max(0, (swing.t - 0.8) / 0.2);
      const head = new THREE.Vector3(0, 1.3, 0).applyEuler(hero.rotation).multiplyScalar(SCALE).add(hero.position);
      thrown.position.lerpVectors(head, swing.ring, back ? 1 - back : out);
      if (out < 1 || back) thrown.rotation.set(0.35, now * 24, 0.2);
      else thrown.rotation.set(Math.PI / 2, 0, facing);
      rope.visible = !back;
      tmp.set(-0.36, 1.05, 0.3).applyEuler(hero.rotation).multiplyScalar(SCALE).add(hero.position); // his right hand
      rope.position.copy(tmp);
      rope.scale.z = tmp.distanceTo(thrown.position);
      rope.lookAt(thrown.position);
    }
    for (const s of sparks) {
      s.life = Math.max(0, s.life - dt * 1.5);
      s.m.visible = s.life > 0;
      if (!s.m.visible) continue;
      s.v.multiplyScalar(Math.exp(-2.5 * dt));
      s.m.position.addScaledVector(s.v, dt);
      s.m.scale.setScalar(s.life * 1.4);
      s.m.material.opacity = s.life;
    }
    for (const f of flashes) {
      f.life = Math.max(0, f.life - dt * 2);
      f.m.visible = f.life > 0;
      f.m.quaternion.copy(camera.quaternion);
      f.m.scale.setScalar(0.3 + (1 - f.life) * 2.6);
      f.m.material.opacity = f.life ** 2;
    }
    for (const d of dust) {
      if (d.life <= 0) continue;
      d.life -= dt * 2.2;
      d.v.multiplyScalar(Math.exp(-3 * dt));
      d.m.position.addScaledVector(d.v, dt);
      d.m.scale.setScalar(0.6 + (1 - d.life) * 1.3);
      (d.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, d.life) * 0.7;
      d.m.visible = d.life > 0;
    }
  }

  // ── the little map ────────────────────────────────────────────────────────
  let map: HTMLCanvasElement | null = null;
  let mapBase: HTMLCanvasElement | null = null;
  const MAP = 300;
  const mx = (x: number) => MAP / 2 + (x * MAP) / (RADIUS * 2 + 8);
  const TINT = { sea: ['#3f86a5', '#efd9b4', '#6b6474', '#fbf0dc', '#cdbb9d'], space: ['#28234a', '#a9a3ba', '#565b78', '#8187a3', '#d9dae6'], deep: ['#1c6a80', '#e6d3a4', '#cfc0a0', '#e2d8c2', '#b8a988'], room: ['#4a2f26', '#a56c45', '#1b1d26', '#2c3350', '#e8e6ee'] };
  function drawBase() {
    const c = document.createElement('canvas');
    c.width = c.height = MAP;
    const g = c.getContext('2d')!;
    const disc = (r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(MAP / 2, MAP / 2, mx(r) - MAP / 2, 0, 7); g.fill(); };
    const [water, land, road, square, houses] = TINT[spec.scene];
    const rect = (x: number, z: number, w: number, d: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(mx(x - w / 2), mx(z - d / 2), mx(w) - MAP / 2, mx(d) - MAP / 2, 6); g.fill(); };
    if (HALF) {
      rect(0, 0, HALF[0] * 2 + 4, HALF[1] * 2 + 4, water);
      rect(0, 0, HALF[0] * 2, HALF[1] * 2, land);
      const [x, z, w, d] = layout.mat!;
      rect(x, z, w, d, square);
      const [sx, , sz, sw] = layout.screen!;
      rect(sx, sz - 1.5, sw + 2, 4, road);
      for (const k of layout.keys!) rect(k[2], k[3], k[4], k[5], houses);
    } else {
      disc(RADIUS + 3, water);
      disc(RADIUS, land);
      disc(62.2, road);
      disc(55.2, land);
      disc(26, square);
    }
    g.fillStyle = houses;
    if (!HALF) for (const b of BOXES) if (b[4] > 3 && b[3] - b[0] > 3) g.fillRect(mx(b[0]), mx(b[2]), mx(b[3]) - mx(b[0]), mx(b[5]) - mx(b[2]));
    for (const p of PLACES) {
      g.fillStyle = ROOFS[p.id];
      if (p.id === 'contact' && !HALF) { g.beginPath(); g.arc(mx(0), mx(0), 13, 0, 7); g.fill(); } else g.fillRect(mx(p.center[0] - p.half[0]), mx(p.center[2] - p.half[1]), mx(p.half[0]) * 2 - MAP, mx(p.half[1]) * 2 - MAP);
    }
    return c;
  }
  let tickMap = 0;
  function drawMap(now: number) {
    if (!map || tickMap++ % 3) return;
    const g = map.getContext('2d')!;
    g.clearRect(0, 0, MAP, MAP);
    g.drawImage((mapBase ??= drawBase()), 0, 0);
    const marks = hunt.marks();
    for (const s of games.marks()) {
      g.fillStyle = s.high ? '#ff5a4d' : '#e09a12';
      g.beginPath(); g.arc(mx(s.at.x), mx(s.at.z), 6, 0, 7); g.fill();
    }
    for (const [at, color] of [[marks.hoop, '#e0912a'], [marks.bug && marks.bug.toArray(), '#e23a2c']] as const) {
      if (!at) continue;
      g.strokeStyle = color; g.lineWidth = 6;
      g.beginPath(); g.arc(mx(at[0]), mx(at[2]), 10 + Math.sin(now * 5) * 3, 0, 7); g.stroke();
    }
    tokens.forEach((k, i) => {
      if (k.got) return;
      g.fillStyle = '#c92a24';
      g.beginPath(); g.arc(Math.max(6, mx(layout.tokens[i][0])), mx(layout.tokens[i][2]), 4.5 + Math.sin(now * 3 + i), 0, 7); g.fill();
    });
    for (const p of others.spots()) {
      g.fillStyle = '#1f6fb5'; g.strokeStyle = '#fff'; g.lineWidth = 3;
      g.beginPath(); g.arc(Math.min(MAP - 12, Math.max(12, mx(p.x))), mx(p.z), 8, 0, 7); g.fill(); g.stroke();
    }
    g.strokeStyle = '#1d2440';
    g.lineWidth = 4;
    if (target) g.strokeRect(mx(target.center[0] - target.half[0]) - 2, mx(target.center[2] - target.half[1]) - 2, mx(target.half[0]) * 2 - MAP + 4, mx(target.half[1]) * 2 - MAP + 4);
    g.save();
    g.translate(Math.min(MAP - 12, Math.max(12, mx(pos.x))), mx(pos.z));
    g.rotate(Math.PI - facing);
    g.fillStyle = '#1d2440';
    g.strokeStyle = '#fff';
    g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 11); g.lineTo(0, 5); g.lineTo(-11, 11); g.closePath();
    g.stroke(); g.fill();
    g.restore();
  }

  // ── input ─────────────────────────────────────────────────────────────────
  const off = new AbortController();
  const on = <K extends keyof WindowEventMap>(k: K, fn: (e: WindowEventMap[K]) => void, o: AddEventListenerOptions = {}) =>
    addEventListener(k, fn, { signal: off.signal, ...o });
  const jump = (down: boolean) => {
    if (down && !jumpHeld) jumpAsk = 0.14;
    jumpHeld = down;
  };
  const GAME = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);
  on('keydown', (e) => {
    if (!playing || step_ !== null || e.ctrlKey || e.metaKey || e.altKey) return;
    // Space and Enter must still press a focused button or link.
    const el = e.target as HTMLElement;
    if (el.closest?.('a,button,input,textarea,select,dialog') && (e.code === 'Space' || e.code === 'Enter')) return;
    if (GAME.has(e.code)) { e.preventDefault(); keys.add(e.code); }
    if (e.code === 'Space' && !e.repeat) jump(true);
    if (e.code === 'KeyE' && !e.repeat) api.hook();
    if (e.code === 'KeyH' && !e.repeat) api.wave();
    if (!e.repeat) desk?.real(e.code);
  });
  on('keyup', (e) => { keys.delete(e.code); if (e.code === 'Space') jump(false); });
  on('blur', () => { keys.clear(); jump(false); stick.x = stick.y = 0; });
  let drag: { id: number; x: number; y: number; moved: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, { signal: off.signal });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || !playing) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * 0.0052;
    pitch = Math.min(1.15, Math.max(-0.12, pitch + dy * 0.004));
    lastLook = time.value;
  }, { signal: off.signal });
  const ray = new THREE.Raycaster();
  const up = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const tap = drag.moved < 8 && e.type === 'pointerup';
    drag = null;
    if (!tap || !playing || swing) return;
    // Tapping a building sends the hook there if it is in reach.
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    if (desk?.tap(ray)) return;
    let pick: Place | null = null;
    let closest = Infinity;
    const box = new THREE.Box3();
    for (const p of PLACES) {
      if (p.id === place) continue;
      box.min.set(p.center[0] - p.half[0], 0, p.center[2] - p.half[1]);
      box.max.set(p.center[0] + p.half[0], p.center[1] + 6.5, p.center[2] + p.half[1]);
      const h = ray.ray.intersectBox(box, tmp);
      if (h && h.distanceTo(camera.position) < closest) { closest = h.distanceTo(camera.position); pick = p; }
    }
    if (pick && Math.hypot(pick.land[0] - pos.x, pick.land[2] - pos.z) <= reach()) fly(pick);
  };
  canvas.addEventListener('pointerup', up, { signal: off.signal });
  canvas.addEventListener('pointercancel', up, { signal: off.signal });
  canvas.addEventListener('wheel', (e) => {
    if (!playing) return;
    e.preventDefault();
    pitch = Math.min(1.15, Math.max(-0.12, pitch + e.deltaY * 0.0008));
    yaw += e.deltaX * 0.0012;
    lastLook = time.value;
  }, { signal: off.signal, passive: false });

  const resize = () => {
    stale = false;
    // enough pixels to look sharp, and no more: a big screen would ask for tens of millions
    ratio = Math.min(devicePixelRatio, touch ? 1.75 : 2, Math.sqrt(3.6e6 / (innerWidth * innerHeight))) * sharp;
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = baseFov = camera.aspect < 0.8 ? 62 : 50;
    bloom?.setPixelRatio(ratio);
    bloom?.setSize(innerWidth, innerHeight);
    sea.getRenderTarget().setSize(Math.ceil(innerWidth * (touch ? 0.35 : 0.5)), Math.ceil(innerHeight * (touch ? 0.35 : 0.5)));
    for (const m of [halos.material, motes.material, mist.material, vents.material] as THREE.ShaderMaterial[]) m.uniforms.px.value = innerHeight * ratio;
    camera.updateProjectionMatrix();
  };
  on('resize', () => { stale = true; });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!dead) hooks.onLost(); }, { signal: off.signal });
  resize();
  raf = requestAnimationFrame(tick);

  const api: World = {
    start() {
      if (playing) return;
      playing = true;
      leave.p.copy(camera.position);
      leave.q.copy(camera.quaternion);
      leave.t = calm ? 0 : 1;
      place = 'home';
      yaw = spec.yaw;
      facing = Math.PI + spec.yaw;
      look.copy(pos).y += 1.9;
      near = 7;
      hooks.onPlace('home');
    },
    travel(id) {
      const p = PLACES.find((x) => x.id === id);
      if (!p) return;
      api.start();
      if (id !== place) fly(p, true);
    },
    hook() { if (playing && games.act(pos)) return; if (playing && target && !swing) fly(target); },
    steer(x, y) { stick.x = x; stick.y = y; },
    jump,
    craft(n) {
      if (n !== null && step_ === null) {
        api.start();
        leave.t = 0;
        keys.clear();
        jump(false);
        shot.p.copy(camera.position);
        shot.look.copy(look);
      }
      if (n === null && step_ !== null) { leave.p.copy(camera.position); leave.q.copy(camera.quaternion); leave.t = calm ? 0 : 1; }
      step_ = n === null ? null : Math.min(SHOTS.length - 1, Math.max(0, n));
    },
    night(v) { nightWant = v ? 1 : 0; },
    async hero(id) {
      if (!bodies[id]) {
        const g = await loader.loadAsync(`${assets}/${HEROES[id].model}`);
        if (dead) return;
        if (!bodies[id]) dress(id, g.scene);
      }
      if (HEROES[id] === who && hero.children[0] === bodies[id]!.model) { squash = 0.7; return; }
      swing = null;
      grounded = false;
      dress(id);
      squash = 0.9;
      puff(8, 2.2);
    },
    players: (list, me) => others.roster(list, me),
    moved: (key, at) => others.moved(key, at),
    here: () => `${[pos.x * 10, pos.y * 10, pos.z * 10, Math.atan2(Math.sin(facing), Math.cos(facing)) * 10, mode].map(Math.round).join(',')}${games.hidden() ? `;9${hide.kind()}` : said && `;${said}`}`,
    wave() { if (playing) { waving = 2.4; face.feel('happy', 2.4, time.value); } },
    dance() { if (playing && !swing) { dancing = 12; vel.set(0, vel.y, 0); face.feel('happy', 12, time.value); } },
    react(i) {
      if (!playing || !REACTIONS[i] || games.hidden()) return;
      said = `${i}${(Number(said[1] ?? 0) + 1) % 10}`;
      sayFor = 3;
      mine.textContent = REACTIONS[i];
      if (i === 4) burst(tmp.copy(pos).setY(pos.y + 3), '#ffcf5c');
      sfx.right();
    },
    play(game) {
      hunt.run(false);
      said = '';
      games.play(game);
      starting = game?.kind === 'race';
      if (!game) return;
      api.start();
      dancing = 0;
      if (!starting) return;
      swing = null;
      const at = v3(PLACES.find((p) => p.id === 'home')!.land);
      pos.copy(at).y += 0.4;
      vel.set(0, 0, 0);
    },
    chase: (key, me, keys, caught) => games.chase(key, me, keys, caught),
    daily: (seed) => games.hideDaily(seed),
    restore(skillsHad, bugsHad) {
      for (const i of skillsHad) if (tokens[i]) { tokens[i].got = 1; tokens[i].o.visible = false; }
      hunt.restore(bugsHad);
    },
    run(on) {
      hunt.run(on);
      const to = hunt.goal();
      if (!on || !to) return;
      api.start();
      const home = v3(PLACES.find((p) => p.id === 'home')!.land);
      swing = null;
      pos.copy(home).y += 0.4;
      vel.set(0, 0, 0);
      yaw = Math.atan2(pos.x - to[0], pos.z - to[2]);
      facing = yaw + Math.PI;
      turnBy = 0;
    },
    hint() {
      const at = hunt.hint(pos);
      if (at && !swing) { yaw = Math.atan2(pos.x - at.x, pos.z - at.z); turnBy = 0; lastLook = time.value; }
    },
    tidy() { physics?.reset(); },
    reword() { desk?.redraw(); },
    map(c) { map = c; if (c && c.height !== MAP) c.width = c.height = MAP; },
    dispose() {
      dead = true;
      sfx.stop();
      others.dispose();
      bloom?.dispose();
      rays?.dispose();
      sea.getRenderTarget().dispose();
      env?.dispose();
      cancelAnimationFrame(raf);
      off.abort();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        for (const x of [m.material].flat()) (x as THREE.Material | undefined)?.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss(); // the next map gets a canvas of its own
    },
  };
  // Lets a test stop the loop and draw exact frames.
  if (location.hash === '#test') (window as unknown as { __town?: unknown }).__town = {
    pause: () => cancelAnimationFrame(raf),
    run: (s: number, picture = true) => { for (let i = 0; i < s * 60; i++) update(1 / 60); if (picture) draw(); },
    state: () => ({ pos: pos.toArray(), grounded, place, target: target?.id, swinging: !!swing, yaw, desk: desk?.test(), hunt: hunt.test(), others: others.test(), games: games.test() }),
    feel: (m: Mood) => { facing = 0.35; face.feel(m, 3, time.value); near = 4; dist = 5; },
    put: (x: number, y: number, z: number) => { pos.set(x, y, z); vel.set(0, 0, 0); grounded = false; },
    view: (y: number, p: number) => { yaw = y; pitch = p; lastLook = time.value; },
    // Pixels that are not a number: one is enough for the bloom to wipe out the picture.
    broken: () => {
      const w = 480, h = 300;
      const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
      renderer.setRenderTarget(t);
      renderer.render(scene, camera);
      const px = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(t, 0, 0, w, h, px);
      renderer.setRenderTarget(null);
      t.dispose();
      let n = 0, at = -1;
      for (let i = 0; i < px.length; i++) if ((px[i] & 0x7c00) === 0x7c00) { n++; at = i >> 2; }
      return n ? [n, at % w, h - Math.floor(at / w)] : null;
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  };
  return api;
}

/** The face of a skill token. */
function label(text: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#16305e';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#ffd58a';
  g.lineWidth = 6;
  g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
  let size = 70;
  do { g.font = `600 ${size}px "Fredoka Variable", sans-serif`; size -= 2; } while (g.measureText(text).width > 200);
  g.fillStyle = '#fff3d6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 134);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
