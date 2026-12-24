/** The solid things on the home page: phone, handheld, wall screen, API board, database. */
import * as THREE from 'three';

/** An iOS-style outline: a superellipse rather than a square with round corners. */
export function squircle(w: number, h: number, n: number) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
    const x = Math.sign(c) * Math.abs(c) ** (2 / n) * w / 2, y = Math.sign(d) * Math.abs(d) ** (2 / n) * h / 2;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  return s;
}
export function slabShape(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
    .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
export const extrude = (shape: THREE.Shape, depth: number, bevel: number) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments: 24 });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
};
/** The picture on the front: the same outline, laid just above the slab. */
export const face = (shape: THREE.Shape, w: number, h: number, z: number, crop = 0) => {
  const g = new THREE.ShapeGeometry(shape, 24);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, crop + (p.getX(i) / w + .5) * (1 - 2 * crop), crop + (p.getY(i) / h + .5) * (1 - 2 * crop));
  g.translate(0, 0, z);
  return g;
};

/** A photographer's room: dark, with a few big soft lights to reflect. */
export function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x35313a);
  const light = (x: number, y: number, z: number, w: number, h: number, power: number, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  light(-6, 5, 5, 5, 7, 7);
  light(7, 2, 3, 2, 9, 9, 0xfff0e2);
  light(0, 9, -2, 12, 3, 6);
  light(0, -7, 3, 10, 2, 1.6, 0xd9d4ff);
  light(-8, -1, -4, 2, 8, 8, 0xe6ecff);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(room, .025).texture;
  pm.dispose();
  return tex;
}

const physical = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
const add = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };

/** A canvas shown as a lit screen, under a pane that only adds reflections. */
export function display(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { canvas, g: canvas.getContext('2d')!, map, lit: new THREE.MeshBasicMaterial({ map, toneMapped: false }) };
}
const pane = () => physical({ color: '#000', roughness: .12, envMapIntensity: .11, specularIntensity: .2, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });

export interface Device { group: THREE.Group; screen: THREE.Mesh }

export function phone(lit: THREE.Material): Device {
  const group = new THREE.Group();
  const metal = physical({ color: '#8d8790', roughness: .24, metalness: 1 }), black = physical({ color: '#08070a', roughness: .3, clearcoat: 1 });
  const back = physical({ color: '#2a2630', roughness: .42, clearcoat: .7, clearcoatRoughness: .3 });
  add(group, extrude(slabShape(.482, .984, .077), .066, .016), metal);
  add(group, new THREE.ShapeGeometry(slabShape(.466, .968, .07), 24), black, 0, 0, .0334);
  add(group, new THREE.ShapeGeometry(slabShape(.462, .964, .068), 24).rotateY(Math.PI), back, 0, 0, -.0334);
  const glass = slabShape(.446, .948, .06);
  const screen = add(group, face(glass, .438, .948, .0344), lit);
  add(group, face(glass, .446, .948, .0352), pane()).renderOrder = 2;
  add(group, new THREE.ShapeGeometry(slabShape(.118, .033, .0165), 16), new THREE.MeshBasicMaterial({ color: '#000' }), 0, .436, .0356);
  // buttons
  for (const [x, y, h] of [[-.243, .27, .035], [-.243, .19, .07], [-.243, .1, .07], [.243, .16, .11]]) add(group, new THREE.BoxGeometry(.008, h, .022), metal, x, y, 0);
  // camera island on the back
  const island = new THREE.Group();
  island.position.set(.112, .352, -.034); island.rotation.y = Math.PI; group.add(island);
  add(island, extrude(slabShape(.2, .2, .055), .024, .007), back);
  for (const [x, y] of [[-.045, .045], [-.045, -.045], [.045, 0]]) {
    add(island, new THREE.CylinderGeometry(.038, .04, .02, 40).rotateX(Math.PI / 2), metal, x, y, .018);
    add(island, new THREE.CylinderGeometry(.031, .031, .003, 40).rotateX(Math.PI / 2), physical({ color: '#050409', roughness: .05, clearcoat: 1 }), x, y, .029);
    add(island, new THREE.SphereGeometry(.013, 20, 12).scale(1, 1, .4), physical({ color: '#1b2c66', roughness: .1, clearcoat: 1 }), x, y, .03);
  }
  return { group, screen };
}

/** A rugged warehouse terminal: thick, with yellow triggers and real keys. */
export function handheld(lit: THREE.Material): Device {
  const group = new THREE.Group();
  const shell = physical({ color: '#26262b', roughness: .62 }), rubber = physical({ color: '#111114', roughness: .85 }), yellow = physical({ color: '#ffc21f', roughness: .4, clearcoat: .5 });
  add(group, extrude(slabShape(.53, 1.03, .06), .13, .024), shell);
  for (const y of [.47, -.47]) add(group, extrude(slabShape(.556, .13, .05), .15, .028), rubber, 0, y, 0);
  add(group, new THREE.ShapeGeometry(slabShape(.47, .83, .03), 16), physical({ color: '#060608', roughness: .3, clearcoat: 1 }), 0, .06, .066);
  const glass = slabShape(.436, .782, .012);
  const screen = add(group, face(glass, .436, .782, .0672), lit); screen.position.y = .06;
  add(group, face(glass, .436, .782, .068), pane(), 0, .06, 0).renderOrder = 2;
  for (const x of [-.276, .276]) add(group, extrude(slabShape(.034, .2, .016), .07, .01), yellow, x, .14, 0);
  for (const x of [-.13, 0, .13]) add(group, extrude(slabShape(.1, .046, .02), .03, .008), x ? rubber : yellow, x, -.416, .084);
  add(group, new THREE.BoxGeometry(.3, .03, .07), physical({ color: '#3a0508', roughness: .08, clearcoat: 1 }), 0, .526, -.02);
  return { group, screen };
}

/** A wall screen for the server side. */
export function monitor(lit: THREE.Material): Device {
  const group = new THREE.Group();
  const metal = physical({ color: '#8d8790', roughness: .26, metalness: 1 });
  add(group, extrude(slabShape(1.26, .84, .035), .04, .012), metal);
  add(group, new THREE.ShapeGeometry(slabShape(1.244, .824, .03), 16), physical({ color: '#060608', roughness: .3, clearcoat: 1 }), 0, 0, .0206);
  const glass = slabShape(1.2, .787, .018);
  const screen = add(group, face(glass, 1.2, .787, .0214), lit);
  add(group, face(glass, 1.2, .787, .0222), pane()).renderOrder = 2;
  add(group, new THREE.BoxGeometry(.16, .3, .02), metal, 0, -.5, -.03);
  add(group, extrude(slabShape(.46, .24, .04), .022, .008).rotateX(-Math.PI / 2), metal, 0, -.65, -.01);
  return { group, screen };
}

export function shadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  f.addColorStop(0, 'rgba(0,0,0,.55)'); f.addColorStop(.5, 'rgba(0,0,0,.2)'); f.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  o.renderOrder = -1;
  return o;
}
