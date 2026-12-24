/**
 * The live 3D layer of the home page: one canvas behind the words. A phone stays
 * with the visitor from the first screen to the last and runs a small working copy
 * of each app; between two projects it turns once, and comes back as whatever the
 * next one needs. In the services part it opens up into app, API and database.
 *
 * It reads the page instead of owning it. Every element with data-scene is a stop,
 * [data-act] buttons trigger the action of the screen beside them, and the page is
 * complete without this file: icons then show as plain images.
 */
import * as THREE from 'three';
import { display, extrude, face, handheld, monitor, phone, shadow, slabShape, squircle, studio, type Device } from './devices';
import { createScreens, drawHome, type ScreenId } from './screens';

interface Pose { x: number; y: number; z: number; s: number; rx: number; ry: number; rz: number }
const pose = (x: number, y: number, s: number, rx = 0, ry = 0, rz = 0, z = 0): Pose => ({ x, y, z, s, rx, ry, rz });
const KEYS = ['x', 'y', 'z', 's', 'rx', 'ry', 'rz'] as const;
const mix = (a: Pose, b: Pose, t: number) => Object.fromEntries(KEYS.map((k) => [k, a[k] + (b[k] - a[k]) * t])) as unknown as Pose;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const TURN = Math.PI * 2;

// Where the icons float around the phone: x and y in phone heights from its middle.
const ORBIT = [pose(-.35, .38, .19, .1, .5, .12, .5), pose(.4, .36, .16, .2, -.5, -.14, -.5), pose(.37, -.05, .22, -.1, -.5, .1, .8), pose(-.29, -.4, .22, .08, .45, -.1, 1),
  pose(.33, -.4, .18, .2, -.4, .16, .8), pose(-.55, .43, .12, -.2, .5, .2, -.8), pose(.44, .17, .13, -.3, -.4, -.12, -.8)];
// The angle the device is seen from, project by project.
const ANGLES = [[.06, -.42, .04], [.1, .36, -.05], [.08, -.46, .07], [.05, .3, .03], [.14, -.38, -.06], [.06, -.48, .08], [.05, -.34, .01]];
const SERVICES: ScreenId[] = ['librairie_bosphore', 'inventory_scanner', 'bosphore_dispatching', 'bosphore_statistics'];

export function mountStage(root: HTMLElement, canvas: HTMLCanvasElement): () => void {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return () => {};
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = .92;
  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  const sun = new THREE.DirectionalLight(0xfff1e4, 1.6);
  sun.position.set(-4, 6, 8);
  scene.add(sun);
  const FAR = 14;
  const cam = new THREE.PerspectiveCamera(26, 1, .1, 60);
  cam.position.z = FAR;

  // ── the seven icons ──────────────────────────────────────────────────────
  const shape = squircle(1, 1, 5), body = extrude(shape, .24, .035);
  const loader = new THREE.TextureLoader();
  const waits: Promise<unknown>[] = [document.fonts.load('600 20px "Instrument Sans Variable"')];
  const pictures: (CanvasImageSource | null)[] = [];
  const names: string[] = [];
  const tiles = [...root.querySelectorAll<HTMLElement>('[data-tile]')].map((el, k) => {
    const g = new THREE.Group();
    const color = el.dataset.edge!;
    const edge = new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: 1, clearcoatRoughness: .08 });
    const front = new THREE.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .55, clearcoatRoughness: .05, envMapIntensity: .75, polygonOffset: true, polygonOffsetFactor: -2 });
    const img = el.querySelector('img');
    pictures[k] = null; names[k] = el.dataset.tile!;
    if (img) {
      waits.push(loader.loadAsync(img.src).then((t) => {
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; front.map = t; front.color.set('#fff'); front.needsUpdate = true;
        const im = t.image as HTMLImageElement, c = document.createElement('canvas'), m = Number(el.dataset.crop ?? 0) * im.naturalWidth;
        c.width = c.height = 180; c.getContext('2d')!.drawImage(im, m, m, im.naturalWidth - 2 * m, im.naturalHeight - 2 * m, 0, 0, 180, 180); pictures[k] = c;
      }));
    } else {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const x = c.getContext('2d')!;
      x.fillStyle = color; x.fillRect(0, 0, 512, 512);
      x.fillStyle = '#17131b'; x.font = '700 190px "Instrument Sans Variable", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('API', 256, 268);
      front.map = new THREE.CanvasTexture(c); front.map.colorSpace = THREE.SRGBColorSpace; front.color.set('#fff');
    }
    g.add(new THREE.Mesh(body, edge), new THREE.Mesh(face(squircle(.94, .94, 5), 1, 1, .1215, Number(el.dataset.crop ?? 0)), front));
    scene.add(g);
    return { g, push: new THREE.Vector2(), v: new THREE.Vector2() };
  });

  // ── devices and what runs on them ────────────────────────────────────────
  const screens = createScreens(root.lang);
  const ids = [...root.querySelectorAll<HTMLElement>('[data-screen]')].map((el) => el.dataset.screen as ScreenId);
  const rig = new THREE.Group(), under = shadow();
  scene.add(rig, under);
  const make = (w: number, h: number, scale: number, build: (m: THREE.Material) => Device) => {
    const d = display(Math.round(w * scale), Math.round(h * scale));
    const device = build(d.lit);
    rig.add(device.group);
    return { ...device, ...d, scale };
  };
  const mobile = make(390, 844, 1.8, phone), rugged = make(390, 700, 1.8, handheld), wall = make(900, 590, 1.35, monitor);
  type Kit = typeof mobile;
  const kits: Kit[] = [mobile, rugged, wall];
  const kitOf = (id: ScreenId | null) => (id === 'inventory_scanner' ? rugged : id === 'pos_finance' ? wall : mobile);

  const api = new THREE.Group();
  api.add(new THREE.Mesh(extrude(slabShape(.62, .98, .07), .05, .012), new THREE.MeshPhysicalMaterial({ color: '#ffb238', roughness: .3, clearcoat: 1 })));
  const COLS = 9, ROWS = 15;
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(.034, .034, .03), new THREE.MeshPhysicalMaterial({ color: '#17131b', roughness: .35, clearcoat: 1 }), COLS * ROWS);
  api.add(pins);
  const data = new THREE.Group();
  const discs = [0, 1, 2].map((i) => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#2f6bff', roughness: .28, clearcoat: 1, emissive: '#9cc0ff', emissiveIntensity: 0 });
    const d = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .2, 72, 1), m);
    d.position.y = (i - 1) * .25;
    data.add(d);
    return m;
  });
  const LANES = [-.16, .16].flatMap((x) => [-.28, 0, .28].map((y) => [x, y]));
  const line = new THREE.MeshBasicMaterial({ color: '#17131b', transparent: true, opacity: .35 });
  const lines = LANES.map(([x, y]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.0035, .0035, 1, 6).rotateX(Math.PI / 2), line);
    m.position.set(x, y, 0);
    rig.add(m);
    return m;
  });
  const packets = LANES.map(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.024, 20, 14), new THREE.MeshBasicMaterial({ color: '#e0140c', toneMapped: false }));
    rig.add(m);
    return m;
  });
  rig.add(api, data);

  // ── scenes ───────────────────────────────────────────────────────────────
  let W = 1, H = 1, tall = false, dirty = true, slow = 0, sharp = 1;
  type Stop = { el: HTMLElement; kind: string; from: number; to: number; screen: ScreenId | null; turn: number };
  let stops: Stop[] = [];
  function measure() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(4.2e6 / (w * h))) * sharp);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    H = 2 * FAR * Math.tan((cam.fov * Math.PI) / 360);
    W = H * cam.aspect;
    tall = w / h < .85;
    const vh = innerHeight;
    stops = [...root.querySelectorAll<HTMLElement>('[data-scene]')].map((el, n) => {
      const r = el.getBoundingClientRect(), top = r.top + scrollY, kind = el.dataset.scene!;
      const screen = kind.startsWith('app-') ? ids[Number(kind.slice(4))] : kind.startsWith('make-') ? SERVICES[Number(kind.slice(5))] : null;
      // the first app opens on the phone; after that the device turns once per scene
      return { el, kind, screen, turn: calm ? 0 : Math.max(0, n - 1), from: top, to: Math.max(top, top + r.height - vh) };
    });
    dirty = true;
  }
  /** Where the page is: scene i, and how far on the way to scene i + 1. */
  function where(y: number): [number, number] {
    let i = 0;
    while (i < stops.length - 1 && y >= stops[i + 1].from) i++;
    if (i === stops.length - 1) return [i, 0];
    return [i, clamp((y - stops[i].to) / Math.max(1, stops[i + 1].from - stops[i].to))];
  }

  /** The device: s is its height as a share of the screen's. */
  function rigAt(i: number, hold: number): [Pose, number] {
    const { kind, screen, turn } = stops[i], spin = turn * TURN;
    const n = Number(kind.slice(kind.indexOf('-') + 1));
    if (kind === 'about') return [pose(tall ? 0 : .5, 2.6, .8, .5, -.4 + spin, .2), 0];
    const crowd = kind === 'hero' || kind === 'contact';
    const a = crowd ? [.07, -.36, .04] : kind === 'make-2' ? [.4, -.74, .08] : ANGLES[kind.startsWith('make-') ? n + 2 : n];
    const open = kind === 'make-2' ? 1 : 0, k = kitOf(screen);
    const sway = crowd ? 0 : (hold - .5) * .3;
    if (tall) {
      // on a phone the device hangs from the top and the words cover its lower part
      const wide = (W / H) * (k === wall ? .66 : crowd ? .92 : open ? .7 : k === rugged ? 1.16 : 1.3), top = crowd ? .11 : open ? .13 : k === rugged ? .1 : .085;
      return [pose(0, 1 - 2 * (top + wide * .49), wide, a[0] * .6, a[1] * .8 + sway + spin, a[2] * .7), open];
    }
    const fit = Math.min(1, cam.aspect / 1.62);
    const s = (k === wall ? .68 : kind === 'contact' ? .72 : crowd ? .8 : open ? .53 : k === rugged ? .78 : .84) * fit;
    return [pose(k === wall ? .47 : crowd ? .6 : open ? .52 : .5, kind === 'contact' ? .06 : crowd ? -.03 : -.05, s, a[0], a[1] + sway + spin, a[2]), open];
  }
  function tileAt(i: number, k: number, at: Pose): Pose {
    const kind = stops[i].kind, o = ORBIT[k];
    const crowd = kind === 'hero' || kind === 'contact';
    const px = (2 * at.s * H) / W; // one device height, in half screens
    if (crowd) return pose(at.x + o.x * px * (tall ? 1.02 : 1), at.y + o.y * at.s * 2, o.s * at.s, o.rx, o.ry * (kind === 'hero' ? 1 : -1), o.rz * (kind === 'hero' ? 1 : -1), o.z);
    if (kind === `app-${k}` && !tall) { const wide = kitOf(stops[i].screen) === wall; return pose(at.x + (wide ? -.56 : .33) * px, at.y - (wide ? .34 : .27) * at.s * 2, .2 * at.s, -.05, wide ? .42 : -.45, wide ? -.1 : .1, 1.4); }
    return pose(at.x, at.y, 0, 0, 0, 0, -.6); // waiting inside the phone
  }

  const mouse = new THREE.Vector2(9, 9), lean = new THREE.Vector2(), ray = new THREE.Raycaster();
  const start = performance.now();
  let at = scrollY, last = start, raf = 0, ready = false, seen = -1, born = 0;
  let live: { kit: Kit; id: ScreenId | null } = { kit: mobile, id: null };
  let idle = 0, touched = false, burst = -1, spin = 0, spinV = 0, grab: { x: number; from: number; moved: boolean } | null = null, over = false, opened = 0;
  const q = new THREE.Matrix4();
  const put = (o: THREE.Object3D, p: Pose) => {
    // things nearer or farther keep their place on the screen
    const f = (FAR - p.z) / FAR;
    o.position.set((p.x * W * f) / 2, (p.y * H * f) / 2, p.z);
    o.rotation.set(p.rx, p.ry, p.rz);
    o.scale.setScalar(Math.max(.0001, p.s * H));
  };
  const act = () => {
    if (!live.id) return;
    screens[live.id].act();
    if (stops[seen]?.kind === 'make-2') burst = 0;
  };

  let owed = 0;
  function paint(step: number) {
    owed += step;
    if (owed < 1 / 45) return;
    const dt = owed;
    owed = 0;
    const { kit, id } = live, { g } = kit;
    g.setTransform(kit.scale, 0, 0, kit.scale, 0, 0);
    if (id && opened >= 1) screens[id].draw(g, dt);
    else drawHome(g, pictures, names, opened, () => screens[ids[0]].draw(g, dt));
    kit.map.needsUpdate = true;
  }

  function draw(now: number) {
    // a graphics card that cannot keep up gets fewer pixels, not fewer frames
    slow = now - last > 26 && now - last < 400 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && renderer.getPixelRatio() * .75 >= .99) { slow = 0; sharp *= .75; measure(); }
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    at = calm ? scrollY : Math.abs(scrollY - at) > innerHeight * 4 ? scrollY : damp(at, scrollY, 11, dt);
    lean.x = damp(lean.x, Math.abs(mouse.x) > 1 ? 0 : mouse.x, 4, dt);
    lean.y = damp(lean.y, Math.abs(mouse.y) > 1 ? 0 : mouse.y, 4, dt);
    const T = calm ? 0 : (now - start) / 1000;
    const [i, raw] = where(at);
    const t = smooth(raw), j = Math.min(stops.length - 1, i + 1);
    const hold = (n: number) => (calm ? .5 : clamp((at - stops[n].from) / Math.max(1, stops[n].to - stops[n].from)));
    const enter = calm ? 9 : (now - born) / 1000;

    // the device
    const [pa, ea] = rigAt(i, hold(i)), [pb, eb] = rigAt(j, i === j ? hold(i) : 0);
    const p = mix(pa, pb, t);
    const came = 1 - (1 - clamp(enter / 1.5)) ** 4;
    p.y -= (1 - came) * 1.5; p.ry += (1 - came) * -2.4;
    if (!grab) { spinV += (-spin * 22 - spinV * 4.2) * dt; spin += spinV * dt; }
    p.rx += -lean.y * .14 + Math.sin(T * .5) * .02; p.ry += lean.x * .22 + Math.cos(T * .4) * .03 + spin; p.y += Math.sin(T * .7) * .008;
    // what it shows changes while it is edge on
    const first = i === 0 && stops[j].kind === 'app-0';
    const past = stops[i].turn === stops[j].turn ? t > .5 : p.ry - spin - stops[i].turn * TURN > Math.PI / 2;
    const shown = first ? stops[t > .02 ? 1 : 0] : stops[past ? j : i];
    const kit = kitOf(shown.screen);
    if (kit !== live.kit || shown.screen !== live.id) { live = { kit, id: shown.screen }; idle = 0; }
    opened = first ? smooth(clamp((raw - .12) / .7)) : shown.screen ? 1 : 0;
    kits.forEach((d) => { d.group.visible = d === kit; });
    rig.visible = under.visible = Math.abs(p.y) < 2.2;
    if (rig.visible) {
      put(rig, p);
      put(under, { ...p, y: p.y - .09, z: -2.4, rx: 0, ry: 0, rz: 0 }); under.scale.x *= (kit === wall ? 1.7 : 1) * (.55 + .45 * Math.abs(Math.cos(p.ry))); under.scale.multiplyScalar(1.25);
      const open = ea + (eb - ea) * t;
      kit.group.position.z = open * .72; data.position.z = -open * .82;
      api.scale.setScalar(clamp(open * 1.6, .001)); data.scale.setScalar(clamp(open * 1.6 - .3, .001));
      api.visible = data.visible = open > .02;
      if (burst >= 0) { burst += dt / 2.4; if (burst > 1) burst = -1; }
      const hot = burst < 0 ? -9 : burst < .5 ? burst * 2 : 2 - burst * 2; // 0 at the phone, 1 at the database
      if (api.visible) {
        for (let n = 0; n < COLS * ROWS; n++) {
          const c = n % COLS, r = (n / COLS) | 0, d = Math.hypot(c - 4, r - 7), wave = Math.max(0, Math.sin(T * 2.4 - d * .75)) * .5 + Math.max(0, 1 - Math.abs(hot - .45) * 7) * Math.max(0, 1.6 - d * .12);
          q.makeTranslation((c - 4) * .058, (r - 7) * .058, .03 + wave * .022);
          pins.setMatrixAt(n, q);
        }
        pins.instanceMatrix.needsUpdate = true;
        discs.forEach((m, n) => { m.emissiveIntensity = Math.max(0, 1 - Math.abs(hot - .96) * 9 - n * .12) * .9; });
      }
      lines.forEach((m) => { m.visible = open > .4; m.scale.z = open * 1.54; });
      packets.forEach((m, n) => {
        const f = hot + (n % 3) * .03 - .03;
        m.visible = open > .8 && burst >= 0;
        m.position.set(LANES[n][0], LANES[n][1], (.5 - clamp(f)) * 1.54 * open);
        (m.material as THREE.MeshBasicMaterial).color.set(burst < .5 ? '#e0140c' : '#12a150');
      });
      paint(dt);
      // left alone, the app shows what it does
      const still = raw < .05 && came > .98 && live.id;
      idle = still ? idle + dt : 0;
      if (still && !calm && idle > (touched ? 9 : 2.8)) { idle = 0; act(); }
    }

    tiles.forEach((o, k) => {
      const a = mix(tileAt(i, k, pa), tileAt(j, k, pb), t);
      const e = 1 - (1 - clamp((enter - .35 - k * .07) / 1.1)) ** 4;
      a.s *= e; a.ry += (1 - e) * 3.2 + lean.x * .32; a.rx += -lean.y * .26;
      const w = T * .55 + k * 1.7;
      a.y += Math.sin(w) * .014; a.rz += Math.sin(w * .8) * .03; a.ry += Math.cos(w * .7) * .07;
      // the cursor pushes them aside, a spring brings them back
      const dx = a.x + o.push.x - mouse.x, dy = a.y + o.push.y - mouse.y, d = Math.hypot(dx * cam.aspect, dy) || 1, reach = a.s * 1.3;
      if (d < reach && !calm) { o.v.x += (dx / d) * (reach - d) * 9 * dt; o.v.y += (dy / d) * (reach - d) * 9 * dt; }
      o.v.x += (-o.push.x * 26 - o.v.x * 5) * dt; o.v.y += (-o.push.y * 26 - o.v.y * 5) * dt;
      o.push.x += o.v.x * dt; o.push.y += o.v.y * dt;
      a.x += o.push.x; a.y += o.push.y; a.ry += o.push.x * 2.4; a.rx -= o.push.y * 2.4;
      o.g.visible = Math.abs(a.y) < 1.9 && a.s > .004;
      put(o.g, a);
    });

    if (Math.abs(mouse.x) <= 1 && rig.visible) {
      const hit = touch(mouse.x, mouse.y);
      over = !!hit || grab !== null;
      if (hit && live.id) screens[live.id].hover?.(hit.x, hit.y);
      root.style.cursor = grab?.moved ? 'grabbing' : hit && live.id ? 'pointer' : '';
    } else if (over) { over = false; root.style.cursor = ''; }
    renderer.render(scene, cam);

    // the bar at the top takes the colour of the screen under it, and steps aside while screens change
    const tr = where(scrollY)[1];
    root.dataset.top = stops.findLast((s) => s.from <= scrollY + 40)?.kind ?? 'hero';
    root.toggleAttribute('data-moving', tr > .04 && tr < .96);
    const app = (n: number) => stops[n].kind.startsWith('app-');
    root.toggleAttribute('data-dock', (app(i) && (app(j) || raw < .12)) || (app(j) && raw > .9));
    const now_ = raw > .5 ? j : i;
    if (now_ !== seen) {
      seen = now_; touched = false; burst = -1;
      root.dataset.now = stops[now_].kind;
      root.querySelectorAll<HTMLElement>('[data-jump]').forEach((a) => a.toggleAttribute('data-on', a.dataset.jump === stops[now_].kind));
    }
  }

  let quiet = 0;
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    if (!ready || document.hidden || !stops.length) return;
    // nothing to show beside the career list: leave the graphics card alone
    const [i, r] = where(scrollY);
    if (stops[i].kind === 'about' && r === 0 && Math.abs(at - scrollY) < 1) { if (quiet++ > 3) { last = now; return; } } else quiet = 0;
    if (calm && !dirty && Math.abs(scrollY - at) < .5 && now - last < 33) return;
    dirty = false;
    draw(now);
  }

  /** The point of the screen under the pointer, in the app's own units. */
  function touch(x: number, y: number) {
    ray.setFromCamera(new THREE.Vector2(x, y), cam);
    const hit = ray.intersectObject(live.kit.screen, false)[0];
    if (!hit?.uv) return null;
    return { x: (hit.uv.x * live.kit.canvas.width) / live.kit.scale, y: ((1 - hit.uv.y) * live.kit.canvas.height) / live.kit.scale };
  }
  const ndc = (e: MouseEvent) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2] as const;
  const onLink = (e: Event) => !!(e.target as Element).closest('a, button');
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    mouse.set(...ndc(e));
    if (grab) { if (Math.abs(e.clientX - grab.x) > 6) grab.moved = true; if (grab.moved) { const v = grab.from + (e.clientX - grab.x) * .009; spinV = (v - spin) * 30; spin = v; } }
  };
  const down = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button || calm || onLink(e) || !ready || !touch(...ndc(e))) return;
    e.preventDefault(); // or the drag would select the words
    grab = { x: e.clientX, from: spin, moved: false };
  };
  let dragged = false;
  const up = () => { dragged = !!grab?.moved; spinV = clamp(spinV, -14, 14); grab = null; };
  const tap = (e: MouseEvent) => {
    const button = (e.target as Element).closest('[data-act]');
    if (button) { touched = true; idle = 0; act(); return; }
    if (dragged) { dragged = false; return; }
    if (onLink(e) || !ready || !live.id) return;
    const hit = touch(...ndc(e));
    if (!hit) return;
    touched = true; idle = 0;
    screens[live.id].tap(hit.x, hit.y);
    if (stops[seen]?.kind === 'make-2') burst = 0;
  };
  const away = () => mouse.set(9, 9);
  const lost = (e: Event) => { e.preventDefault(); ready = false; root.classList.remove('is-live'); };
  // the reflections were drawn on the graphics card, so they are lost with it
  const back = () => { scene.environment = studio(renderer); ready = true; dirty = true; root.classList.add('is-live'); };
  const ro = new ResizeObserver(measure);
  ro.observe(root); ro.observe(canvas);
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('blur', up);
  root.addEventListener('pointerdown', down);
  root.addEventListener('click', tap);
  document.documentElement.addEventListener('pointerleave', away);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  measure();
  let gone = false;
  Promise.allSettled(waits).then(() => { kits.forEach((d) => { d.group.visible = true; }); return renderer.compileAsync(scene, cam); }).then(() => {
    if (gone) return;
    ready = true;
    born = last = performance.now();
    draw(born);
    root.classList.add('is-live');
  });
  raf = requestAnimationFrame(loop);
  return () => {
    gone = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('blur', up);
    root.removeEventListener('pointerdown', down);
    root.removeEventListener('click', tap);
    document.documentElement.removeEventListener('pointerleave', away);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', back);
    root.classList.remove('is-live');
    root.style.cursor = '';
    renderer.dispose();
  };
}
