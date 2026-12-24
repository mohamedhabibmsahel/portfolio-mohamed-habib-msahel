/**
 * The look of the town. Its light is baked twice (dusk, and lamps only), so every
 * surface can fade between dusk and night with two texture reads. Colours arrive
 * as square roots, see `encode` in blender/kit.py.
 */
import * as THREE from 'three';
import type { Scene } from './cast';

const lin = (hex: string) => new THREE.Color(hex); // three converts hex to linear

/**
 * How far each technique is switched on, 0 to 1, in the order of the "How it's
 * made" tour: baked light, drawn textures, relief, trees, leaf cards, mirror,
 * moving water, particles, sun shafts, glow.
 */
export const FX = new Float32Array(10).fill(1);

export const U = {
  fx: { value: FX },
  time: { value: 0 },
  night: { value: 0 },
  /** 1 on the moon: a black sky, cold lamps, bare rock. */
  space: { value: 0 },
  /** 1 on the desk: indoors, with no plaster, tiles or sun shafts. */
  room: { value: 0 },
  /** 1 under the sea: blue water, ripples of light, cold lamps. */
  deep: { value: 0 },
  sun: { value: new THREE.Vector3(-0.72, 0.17, -0.67).normalize() },
  haze: { value: lin('#eaa184') },
};
const HAZE = [[lin('#eaa184'), lin('#27305e')], [lin('#3a3266'), lin('#12163a')], [lin('#c99a78'), lin('#1d1a33')], [lin('#2f9fb0'), lin('#0a2c4c')]];
export function setNight(k: number) {
  U.night.value = k;
  const [day, dark] = HAZE[U.space.value + U.room.value * 2 + U.deep.value * 3];
  U.haze.value.lerpColors(day, dark, k);
}
export function setScene(kind: Scene) {
  U.space.value = kind === 'space' ? 1 : 0;
  U.room.value = kind === 'room' ? 1 : 0;
  U.deep.value = kind === 'deep' ? 1 : 0;
  if (kind === 'deep') U.sun.value.set(-0.42, 0.86, -0.3).normalize(); // seen through the surface, high up
  else U.sun.value.set(-0.72, 0.17, -0.67).normalize();
}

const LIGHT = /* glsl */ `
  uniform float time, night, space, room, deep, fx[10]; uniform vec3 haze, sun;
  const vec3 KEY = vec3(-.522, .53, .668); // where the baked sunlight comes from
  // sunlight caught in the air when looking towards the sun
  vec3 shaft(vec3 w){ return vec3(.55, .25, .07) * pow(max(dot(normalize(w - cameraPosition), sun), 0.), 7.) * .55 * (1. - night) * (1. - space) * (1. - room) * (1. - deep) * fx[8]; }
  vec3 dusk(vec3 a, vec3 day, vec3 lamp){
    vec3 warm = lamp * mix(mix(vec3(1.12, .86, .56), vec3(.80, .92, 1.12), space), vec3(.62, 1.02, 1.08), deep);
    day *= mix(mix(1., .7, space), .8, deep); // white hulls in bare sunlight would burn out
    return a * mix(day + warm * .34, day * vec3(.075, .115, .29) + warm * 1.05, night);
  }
  vec3 fogged(vec3 c, vec3 w){
    float d = length(cameraPosition - w);
    if (deep > .5) return mix(c, haze * mix(.8, 1.25, smoothstep(0., 34., w.y)), (1. - exp(-max(d - 6., 0.) * .0125)) * fx[8]);
    float air = (1. - exp(-max(d - 14., 0.) * .0042)) * mix(mix(.42, .16, space), .2, room) * fx[8] * (1. - night * .55);
    return mix(c, haze + shaft(w), max(smoothstep(85., 340., d) * .92, air));
  }`;
const NOISE = /* glsl */ `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  // sunlight gathered into threads by the waves above
  float caustic(vec2 p, float t){ p += vec2(noise(p * .5 + t * .2), noise(p * .5 - t * .17 + 9.)) * 1.6;
    float a = 1. - abs(2. * noise(p * .62 + t * .23) - 1.), b = 1. - abs(2. * noise(p * .81 - t * .19 + 5.) - 1.); return pow(a, 9.) + pow(b, 11.) * .8; }
  // distance to the nearest crack between irregular stones, and a number for the stone
  vec2 stones(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float h = hash(i + g);
      float d = length(g + vec2(h, fract(h * 57.3)) * .85 - f); if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
    return vec2(b - a, id); }
  float fbm(vec2 p){ return noise(p)*.5 + noise(p*2.1+7.)*.27 + noise(p*4.3+3.)*.15 + noise(p*8.7)*.08; }`;

/** Walls, roofs and ground: a light map, plus paving, planks and plaster drawn here. */
export const cityMaterial = (dusk: THREE.Texture, lamps: THREE.Texture) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, duskMap: { value: dusk }, lampMap: { value: lamps } },
    vertexShader: /* glsl */ `
      attribute vec4 color; varying vec4 c; varying vec3 w; varying vec2 u;
      void main(){ c = color; u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */ `
      varying vec4 c; varying vec3 w; varying vec2 u; uniform sampler2D duskMap, lampMap;
      ${LIGHT}${NOISE}
      // a joint between tiles, fading out before it can shimmer
      float joint(vec2 q, float t){ vec2 f = abs(fract(q) - .5), a = fwidth(q); float fade = 1. - smoothstep(.25, .7, max(a.x, a.y));
        vec2 l = smoothstep(.5 - t - a, .5 - t + a, f); return max(l.x, l.y) * fade; }
      // which way the edge of a tile slopes; it fades out before it is too thin to draw
      vec2 bevel(vec2 q, vec2 t, vec2 a){ vec2 f = fract(q) - .5; float fade = 1. - smoothstep(.12, .4, max(a.x, a.y));
        return sign(f) * smoothstep(.5 - t * 1.6 - a, .5 - t * .6, abs(f)) * fade; }
      void main(){
        vec3 a = clamp(c.rgb * c.rgb, 0., 1.), bare = a; vec3 n = normalize(cross(dFdx(w), dFdy(w)) + vec3(0., 1e-9, 0.)); float high = 0.; // height of the surface, in metres
        vec3 lean = vec3(0.); // and its bevelled edges, worked out exactly so that they stay smooth
        float id = floor(c.a * 10. + .5), far = length(cameraPosition - w), near = 1. - smoothstep(30., 90., far);
        if (id == 9.) { // oak: long grain, and boards with their own tone
          vec2 q = n.y > .7 ? w.xz : abs(n.x) > .5 ? w.zy : w.xy; float board = floor(q.y / 13.); q.x += hash(vec2(board, 3.)) * 40.;
          float ringed = noise(vec2(q.x * .035, q.y * .42) + board * 7.) * 7.; float grain = abs(fract(ringed) - .5) * 2.; float fine = noise(vec2(q.x * .5, q.y * 9.));
          a *= .86 + .2 * hash(vec2(board, 1.)); a *= .82 + .22 * grain + .16 * fine; a *= 1. - .22 * smoothstep(.72, .9, noise(vec2(q.x * .8, q.y * 22.))) * near;
          float seam = abs(fract(q.y / 13. + .5) - .5) * 13.; a *= 1. - .45 * smoothstep(.09, .02, seam) * near; high = fine * .02 + grain * .01;
        } else if (id == 1.) { // woven mat
          vec2 q = w.xz * 5.5; float weave = .5 + .5 * sin(q.x * 6.283) * sin(q.y * 6.283); a *= .9 + .22 * weave * (1. - smoothstep(6., 26., far)); a *= .92 + .16 * fbm(w.xz * .3);
        } else if (room > .5) { a *= .96 + .08 * fbm(w.xz * .5 + w.y * .4);
        } else if (n.y > .7) {
          if (id == 2.) { // square: rings of stone setts
            float r = length(w.xz), row = floor(r / .62), arc = floor(max(6., row * 5.)); float t = atan(w.z, w.x) / 6.28318 * arc + mod(row, 2.) * .5;
            vec2 q = vec2(r / .62, t);
            vec2 aw = vec2(fwidth(q.x), length(fwidth(w.xz)) / max(r, .1) / 6.28318 * arc);
            vec2 f = abs(fract(q) - .5); vec2 l = smoothstep(vec2(.455) - aw, vec2(.455) + aw, f);
            float k = 1. - smoothstep(.25, .7, max(aw.x, aw.y));
            a *= 1. + (hash(vec2(row, floor(t))) - .5) * .2 * k; a *= 1. - max(l.x, l.y) * .26 * k; high = noise(w.xz * 7.) * .008;
            vec2 b = bevel(q, vec2(.045), aw); vec2 o = w.xz / max(r, .1); lean = vec3(o.x * b.x - o.y * b.y, 0., o.y * b.x + o.x * b.y);
          } else if (id == 3.) { // promenade and paths: square slabs
            vec2 q = w.xz / .8; a *= 1. + (hash(floor(q)) - .5) * .16 * near; a *= 1. - joint(q, .03) * .25; high = noise(w.xz * 8.) * .007; lean.xz = bevel(q, vec2(.045), fwidth(q));
          } else if (id == 4.) { // asphalt
            a *= .86 + .28 * fbm(w.xz * .35); a *= 1. + (hash(floor(w.xz * 22.)) - .5) * .28 * (1. - smoothstep(8., 28., far)); high = noise(w.xz * 16.) * .012;
          } else if (id == 5.) { // sand, with ripples
            float s = fbm(w.xz * .16); a *= .88 + .26 * s;
            a *= 1. + sin(w.x * 5. + w.z * 2.2 + s * 16.) * .035 * near; a *= 1. + (hash(floor(w.xz * 26.)) - .5) * .13 * (1. - smoothstep(6., 22., far));
            high = sin(w.x * 5. + w.z * 2.2 + s * 16.) * .014 + s * .12 + noise(w.xz * 9.) * .012;
            a = mix(a, a * vec3(.62, .55, .5), smoothstep(65.8, 67.2, length(w.xz)));
          } else if (id == 6.) { // planks
            float grain = noise(vec2(w.x * 1.2, w.z * 14.)) * .6 + noise(vec2(w.x * 3.1, w.z * 41.)) * .4; a *= .8 + .4 * grain; high = grain * .016;
          } else if (id == 7.) { // moon dust, with craters of three sizes
            a *= .84 + .3 * fbm(w.xz * .22); a *= 1. + (hash(floor(w.xz * 24.)) - .5) * .12 * (1. - smoothstep(6., 22., far));
            high = fbm(w.xz * 1.3) * .05 + noise(w.xz * 9.) * .012;
            for (int i = 0; i < 3; i++) { float s = i == 0 ? 7.5 : i == 1 ? 2.9 : 1.1; vec2 q = w.xz / s + float(i) * 13.7, c0 = floor(q); float h = hash(c0 + 3.1);
              if (h < .55) { vec2 m = vec2(.5) + (vec2(hash(c0 + 9.), hash(c0 + 17.)) - .5) * .3; float d = length(fract(q) - m) / (.16 + h * .3);
                high += (smoothstep(.55, .95, d) * (1. - smoothstep(.95, 1.45, d)) - (1. - smoothstep(.2, .9, d)) * .8) * s * .035; a *= 1. - (1. - smoothstep(.5, .95, d)) * .13; } }
          } else if (id == 8.) { // steel deck: big plates, with a stud in each corner
            vec2 q = w.xz / 1.6, f = abs(fract(q) - .5); a *= 1. + (hash(floor(q)) - .5) * .14 * near; a *= 1. - joint(q, .012) * .4;
            a *= 1. + .35 * (1. - smoothstep(.02, .035, length(f - .44))) * (1. - smoothstep(8., 26., far)); a *= .92 + .16 * fbm(w.xz * .4); high = noise(w.xz * 14.) * .003;
            lean.xz = bevel(q, vec2(.02), fwidth(q));
          } else if (w.y > 3.5) { // roof tiles
            vec2 q = w.xz / .7; a *= 1. + (hash(floor(q)) - .5) * .13 * near; a *= 1. - joint(q, .022) * .2; a *= .93 + .14 * fbm(w.xz * .5); high = noise(w.xz * 9.) * .006; lean.xz = bevel(q, vec2(.045), fwidth(q));
          }
        } else if (space > .5) { // hull plates above, bare rock below
          if (w.y < -.2) { vec2 q = vec2(atan(w.z, w.x) * 40., w.y); high = fbm(q * .5) * .5 + fbm(q * 2.1) * .12; a *= .7 + .55 * fbm(q * .9); }
          else { vec2 q = vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y); a *= .95 + .1 * fbm(q * .6); a *= 1. - joint(q / vec2(1.5, 1.), .008) * .16 * near; }
        } else if (w.y < -.2) { // the sea wall: cracked stone, mossy above and wet below
          vec2 q = vec2(atan(w.z, w.x) * 66., w.y); vec2 e = stones(q * vec2(.42, .62) + noise(q * .8) * .35);
          float crack = 1. - smoothstep(.0, .1, e.x);
          a *= (.78 + .4 * e.y) * (1. - crack * .55) * (.85 + .3 * fbm(q * 1.4));
          a = mix(a, vec3(.16, .19, .06), smoothstep(.5, .8, noise(q * .9 + 5.) + (w.y + 1.3) * .22) * .7);
          a *= mix(.5, 1., smoothstep(-2.1, -1.2, w.y + noise(q * vec2(1.2, 0.)) * .5)); high = -crack * .12 + e.y * .1 + fbm(q * 2.5) * .09;
        } else if (abs(n.y) < .5) { // plaster: mottled, streaked under the ledges, dusty at the foot
          float s = length(w.xz) < 4. ? atan(w.z, w.x) * 3.2 : abs(n.x) > abs(n.z) ? w.z : w.x;
          a *= .93 + .14 * fbm(vec2(s, w.y) * .55);
          a *= 1. - .1 * smoothstep(.55, .85, noise(vec2(s * 2.4, w.y * .16)));
          a = mix(a * mix(vec3(.8, .7, .6), vec3(.74, .92, .74), deep), a, smoothstep(.2, mix(1.7, 5., deep), w.y + noise(vec2(s * 1.7, 0.)) * .8));
          a *= 1. + (hash(floor(vec2(s, w.y) * 34.)) - .5) * .07 * (1. - smoothstep(5., 16., far));
          high = noise(vec2(s, w.y) * 2.6) * .009 + noise(vec2(s, w.y) * 11.) * .003;
        }
        a = mix(bare, a, fx[1]);
        // relief: tilt the surface by its height, and light the tilt from where the sun stands
        vec3 dx = dFdx(w), dy = dFdy(w), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
        vec3 tilt = normalize(abs(det) * n - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2) + n * 1e-9);
        tilt = normalize(tilt + lean * .4);
        vec3 from = normalize(mix(KEY, vec3(.3, .7, .4), night));
        a *= 1. + clamp((dot(tilt, from) - dot(n, from)) * 1.7, -.6, .6) * fx[2] * (1. - smoothstep(18., 60., far));
        vec3 plain = vec3(.62) + .45 * max(dot(n, KEY), 0.);
        vec3 col = dusk(a, mix(plain, texture2D(duskMap, u).rgb * 2.6, fx[0]), texture2D(lampMap, u).rgb * 2.6 * fx[0]);
        if (deep > .5 && far < 90.) col *= 1. + caustic(w.xz * .75 + w.y * .3, time) * max(n.y, .28) * (1. - smoothstep(40., 90., far)) * mix(.62, .3, night) * fx[1];
        gl_FragColor = vec4(fogged(col, w), 1.);
        #include <colorspace_fragment>
      }`,
  });

/** Small things: light baked into the corners, and leaves and cloth that sway. */
export const detailMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 color; varying vec4 c; varying vec3 w; uniform float time, fx[10];
      void main(){ c = color; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; float s = uv.x;
        if (uv.y < .5) { p.y -= (1. - fx[3]) * 11.; if (fx[3] < .01) p.y = -999.; } // what grows comes up out of the ground
        float g = .7 + .5 * sin(time * .37 + w.x * .05);
        p.x += (sin(time * 1.5 + w.x * .55 + w.z * .4) + .4 * sin(time * 3.7 + w.z * 1.3)) * s * .34 * g;
        p.z += cos(time * 1.2 + w.z * .5) * s * .26 * g; p.y += sin(time * 2.1 + w.x + w.z) * s * .16 * g;
        gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */ `
      varying vec4 c; varying vec3 w; ${LIGHT}
      void main(){
        if (length(cameraPosition - w) < 1.9) discard; // never look out from inside a bush
        // on thin leaves the colour can overshoot between corners, which would flare up in the bloom
        vec4 k = clamp(c, 0., 1.); vec3 lit = k.rgb * k.rgb * 2.6; float lamp = k.a * k.a * 2.6;
        // the bare colour is not kept, so lamplight is laid on its hue
        float m = max(max(lit.r, lit.g), max(lit.b, .02)); vec3 hue = lit / m * mix(.25, .8, smoothstep(.0, .5, m));
        vec3 warm = mix(mix(vec3(1.12, .86, .56), vec3(.80, .92, 1.12), space), vec3(.62, 1.02, 1.08), deep) * lamp;
        vec3 n = normalize(cross(dFdx(w), dFdy(w)) + vec3(0., 1e-9, 0.)); if (fx[0] < 1.) lit = mix(pow(hue, vec3(1.3)) * (.62 + .45 * max(dot(n, KEY), 0.)), lit, fx[0]);
        vec3 col = mix(lit + hue * warm * .3 * fx[0], lit * vec3(.075, .115, .29) + hue * warm * .8, night);
        gl_FragColor = vec4(fogged(col, w), 1.);
        #include <colorspace_fragment>
      }`,
  });

/** Lamps, lit windows, signs and rings. Bright enough for the bloom to catch. */
export const glowMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'attribute vec4 color; varying vec3 c; varying vec3 w; void main(){ c = color.rgb; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `
      varying vec3 c; varying vec3 w; ${LIGHT}
      void main(){ if (length(cameraPosition - w) < 1.9) discard; gl_FragColor = vec4(fogged(clamp(c * c, 0., 1.) * mix(.8, mix(1.4, 1.65, night), fx[9]), w), 1.);
        #include <colorspace_fragment>
      }`,
  });

/** Things that move: ordinary lights, square-root vertex colours, flat faces. */
export function propMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, color: '#b9b2b0' });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * vColor.rgb;');
  };
  return m;
}

export const skyMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: U,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      varying vec3 d; uniform vec3 sun; uniform float time, night, space, room, deep; uniform vec3 haze;
      ${NOISE}
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      /** Above the moon: stars, a band of dust, the sun, and the Earth. */
      vec3 deepSpace(vec3 n){
        float band = 1. - abs(dot(n, normalize(vec3(.35, .8, .45))));
        vec2 q = vec2(atan(n.z, n.x) * 1.6, n.y * 2.4); float dust = fbm(q * 1.7 + 4.) * fbm(q * 3.9 + 11.);
        vec3 c = vec3(.055, .05, .135) + vec3(.30, .17, .48) * pow(band, 7.) * dust * 1.7 + vec3(.06, .20, .33) * pow(band, 3.) * fbm(q + 30.) * .55;
        for (int i = 0; i < 2; i++) { float s = i == 0 ? 95. : 190.; vec3 cell = floor(n * s), g = fract(n * s) - .5; float r = hash3(cell + float(i) * 7.);
          float on = step(i == 0 ? .991 : .986, r) * smoothstep(.36, .04, length(g)) * (.7 + .3 * sin(time * 1.6 + r * 900.));
          c += on * mix(vec3(1., .86, .7), vec3(.75, .87, 1.), fract(r * 77.)) * (i == 0 ? 1.1 : .6); }
        float s = max(dot(n, sun), 0.); c += (vec3(1., .82, .6) * (pow(s, 26.) * .22 + pow(s, 300.) * .6) + vec3(1.3, 1.2, 1.) * smoothstep(.9985, .9989, s)) * (1. - night * .92);
        vec3 E = normalize(vec3(-.26, .235, -1.06)), side = normalize(cross(vec3(0., 1., 0.), E)), up_ = cross(E, side);
        vec2 p = vec2(dot(n, side), dot(n, up_)) / .135; float r = length(p), front = step(0., dot(n, E));
        if (r < 1.25 && front > .5) {
          vec3 m = vec3(p, sqrt(max(0., 1. - r * r))); vec3 S = normalize(vec3(.75, .35, .55)); float day = smoothstep(-.12, .45, dot(m, S));
          vec2 uv = vec2(atan(m.x, m.z) + time * .012, asin(clamp(m.y, -1., 1.))) * 1.5; float land = smoothstep(.50, .56, fbm(uv * 1.5 + 3.)), cloud = smoothstep(.48, .72, fbm(uv * vec2(2.2, 3.6) + time * .01));
          vec3 e = mix(mix(vec3(.05, .20, .48), vec3(.10, .38, .62), fbm(uv * 3.)), mix(vec3(.20, .42, .20), vec3(.66, .54, .34), smoothstep(.2, .7, abs(m.y) + fbm(uv * 4.) * .4)), land);
          e = mix(e, vec3(.96), max(cloud * .85, smoothstep(.84, .92, abs(m.y)))); e *= .05 + 1.05 * day;
          e += vec3(1., .72, .36) * land * step(.72, noise(uv * 46.)) * pow(1. - day, 4.) * .5; e += vec3(.35, .65, 1.) * pow(1. - m.z, 3.) * (.25 + day);
          c = mix(c, e, 1. - smoothstep(.985, 1.0, r)); c += vec3(.25, .52, 1.) * smoothstep(1.25, 1., r) * step(1., r) * .45 * smoothstep(-1., .8, dot(normalize(p), S.xy)); }
        return c; }
      float slab(vec2 p, vec2 h, float s){ vec2 d = smoothstep(h + s, h - s, abs(p)); return d.x * d.y; }
      /** The room round the desk, as out of focus as it would be from so close. */
      vec3 study(vec3 n){
        float az = atan(n.x, -n.z), up = n.y / max(length(n.xz), .05); // az 0 is behind the monitor
        vec3 wall = mix(vec3(.80, .62, .50), vec3(.62, .45, .42), smoothstep(-.1, 1.4, up)); wall *= .86 + .22 * smoothstep(-2.6, .4, -az) ;
        vec3 dark = mix(vec3(.17, .14, .26), vec3(.08, .07, .17), smoothstep(-.1, 1.2, up));
        // shelves with books
        for (int i = 0; i < 2; i++) { float y = .42 + float(i) * .42; float in_ = smoothstep(1.55, 1.45, abs(az + .1));
          float s = az * 26. + float(i) * 40.; float id = floor(s), h = .10 + .12 * hash(vec2(id, 4.)); float gap = step(.22, hash(vec2(floor(s / 5.), 8.)));
          float book = smoothstep(h + .03, h - .03, up - y) * smoothstep(y - .01, y + .02, up) * in_ * gap; float soft = smoothstep(.0, .3, .5 - abs(fract(s) - .5));
          vec3 c = .5 + .42 * cos(6.283 * (hash(vec2(id, 1.)) + vec3(.02, .28, .55))); c = mix(c, vec3(.85, .62, .42), .35);
          wall = mix(wall, c * .72, book * (.55 + .4 * soft)); dark = mix(dark, c * .16, book * .8);
          float plank = slab(vec2(up - y + .015, 0.), vec2(.018, 1.), .014) * in_; wall = mix(wall, vec3(.42, .25, .16), plank); dark = mix(dark, vec3(.07, .05, .08), plank); }
        // the window he is lit from, with the evening behind it
        float wz = atan(sin(az + 2.45), cos(az + 2.45)); vec2 q = vec2(wz, up - .62); float pane = slab(q, vec2(.62, .56), .03);
        float bars = 1. - .8 * max(smoothstep(.035, .0, abs(q.x)), smoothstep(.035, .0, abs(q.y - .08)));
        vec3 out_ = mix(vec3(1.5, .95, .55), vec3(.75, .55, .72), smoothstep(-.4, .5, q.y)); vec3 late = mix(vec3(.16, .16, .36), vec3(.05, .06, .18), smoothstep(-.4, .5, q.y));
        wall = mix(wall, out_, pane * bars); dark = mix(dark, late, pane * bars);
        // a string of lights, and the city after dark
        for (int i = 0; i < 2; i++) { vec2 g = i == 0 ? vec2(az * 9., (up - 1.38 - .07 * sin(az * 4.5)) * 9.) : q * 11.; vec2 id = floor(g), f = fract(g) - .5; float r = hash(id + float(i) * 31.);
          float on = i == 0 ? step(abs(id.y + .5), .6) : pane * step(.62, r) * step(q.y, -.05); float dot_ = smoothstep(.34, .2, length(f - (vec2(r, fract(r * 9.)) - .5) * .25)) * on;
          vec3 lamp = mix(vec3(1., .72, .36), vec3(1., .5, .45), fract(r * 5.)); wall += lamp * dot_ * (i == 0 ? .5 : .05); dark += lamp * dot_ * (i == 0 ? 1. : .7); }
        // floorboards below
        vec2 fl = n.xz / max(-n.y, .05); float bd = hash(vec2(floor(fl.x * 3.), 2.)); vec3 wood = vec3(.36, .22, .15) * (.8 + .35 * bd);
        float below = smoothstep(.02, -.2, up); wall = mix(wall, wood, below); dark = mix(dark, wood * .22, below);
        return mix(wall, dark, night); }
      void main(){
        if (deep > .5) { // the water, and the surface from below: bright above, and only there
          vec3 n = normalize(d); vec2 q = n.xz / max(n.y, .08); float up = smoothstep(.12, .85, n.y), s = max(dot(n, sun), 0.);
          float wave = caustic(q * 5., time * 1.6) * smoothstep(.25, .7, n.y);
          vec3 c = mix(haze * mix(.55, 1.25, smoothstep(-.5, .35, n.y)), mix(vec3(.20, .78, .80), vec3(.03, .12, .25), night), up);
          c += mix(vec3(.55, .85, .75), vec3(.08, .16, .28), night) * (wave * .45 + pow(s, 24.) * .9 + pow(s, 5.) * .25);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
          return; }
        if (room > .5) { gl_FragColor = vec4(pow(max(study(normalize(d)), 0.), vec3(2.2)), 1.);
          #include <colorspace_fragment>
          return; }
        if (space > .5) { gl_FragColor = vec4(pow(max(deepSpace(normalize(d)), 0.), vec3(2.2)), 1.);
          #include <colorspace_fragment>
          return; }
        vec3 n = normalize(d); float h = max(n.y, 0.), s = max(dot(n, sun), 0.);
        vec3 c = mix(vec3(.99,.65,.45), vec3(.88,.47,.51), smoothstep(0., .16, h));
        c = mix(c, vec3(.45,.33,.60), smoothstep(.12, .42, h)); c = mix(c, vec3(.15,.17,.40), smoothstep(.35, .95, h));
        c += vec3(1., .55, .25) * (pow(s, 10.) * .3 + pow(s, 80.) * .45);
        vec3 k = mix(vec3(.21,.24,.46), vec3(.10,.13,.32), smoothstep(0., .25, h)); k = mix(k, vec3(.03,.04,.14), smoothstep(.2, .9, h));
        // clouds, lit from below by the sun
        vec2 q = n.xz / (h + .16) * vec2(1.1, 1.9) + time * .006;
        float cl = smoothstep(.47, .8, fbm(q)) * smoothstep(.02, .16, h) * (1. - smoothstep(.45, .8, h));
        float edge = smoothstep(.47, .8, fbm(q + sun.xz * .16));
        c = mix(c, mix(vec3(1., .72, .56), vec3(.62, .42, .60), edge), cl * .75); k = mix(k, vec3(.17, .19, .36), cl * .6);
        // two ranges of hills across the bay
        vec2 flat_ = normalize(n.xz + 1e-5); float open_ = 1. - smoothstep(.45, .85, dot(flat_, normalize(sun.xz))); // open sea under the sun
        for (int i = 0; i < 2; i++) { float f = float(i);
          float ridge = (fbm(flat_ * (3.4 + f * 2.6) + 20. + f * 9.) - .3) * (.2 - f * .06) * open_ - .036; // the sea hides what is below the horizon
          float on = 1. - smoothstep(ridge - .0015, ridge + .0015, n.y);
          c = mix(c, mix(vec3(.80,.47,.50), vec3(.62,.37,.48), f), on); k = mix(k, mix(vec3(.15,.18,.37), vec3(.10,.13,.29), f), on);
          s *= 1. - on; }
        c = mix(c, vec3(1.22, 1.1, .86), smoothstep(.9968, .9976, s));
        vec3 cell = floor(n * 130.); float r = hash3(cell); vec3 g = fract(n * 130.) - .5;
        float star = step(.9945, r) * smoothstep(.34, .05, length(g)) * (.6 + .4 * sin(time * 2. + r * 900.)) * (1. - cl);
        c += star * smoothstep(.3, .7, h) * .8; k += star * smoothstep(.06, .3, h);
        vec3 moon = normalize(vec3(.5, .42, -.75)); float md = dot(n, moon);
        k += vec3(.35, .4, .6) * pow(max(md, 0.), 60.) * .5;
        k = mix(k, vec3(1.25, 1.22, 1.08) * (.86 + .2 * noise(n.xy * 60.)), smoothstep(.9982, .9986, md) * (1. - cl * .7));
        gl_FragColor = vec4(pow(mix(c, k, night), vec3(2.2)), 1.);
        #include <colorspace_fragment>
      }`,
  });

/**
 * The bay. `mirror` holds the town drawn upside down (see engine.ts); without it
 * the water falls back to the colour of the sky. Ripples and foam ride a flow
 * field that turns along the coast and pushes in towards it.
 */
export const seaMaterial = (shore: number, mirror: THREE.Texture, mirrorMatrix: THREE.Matrix4) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, shore: { value: shore }, mirror: { value: mirror }, mirrorMatrix: { value: mirrorMatrix }, mirrored: { value: 0 } },
    vertexShader: 'uniform mat4 mirrorMatrix; varying vec4 m; varying vec3 w; void main(){ m = mirrorMatrix * vec4(position, 1.); vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `
      varying vec3 w; varying vec4 m; uniform float shore, mirrored; uniform sampler2D mirror;
      ${LIGHT}${NOISE}
      float wave(vec2 p){ return sin(p.x*.55+time*.9)+sin(p.y*.7-time*.7+p.x*.3)+sin((p.x-p.y)*.95+time*1.3)*.6+noise(p*1.4+time*.5)*1.1; }
      // two copies of a pattern carried by the current, faded into each other before they stretch
      float carried(vec2 p, vec2 flow, float size){
        float a = fract(time * .22), b = fract(time * .22 + .5);
        return mix(noise((p - flow * a * 4.) * size), noise((p - flow * b * 4.) * size + 17.), abs(1. - 2. * a)); }
      void main(){
        float r = length(w.xz), far = length(cameraPosition - w); vec3 view = normalize(cameraPosition - w);
        float still = fx[6], a = wave(w.xz), calm = (1. - smoothstep(60., 300., far) * .75) * mix(.12, 1., still);
        vec2 out_ = w.xz / max(r, .1), flow = vec2(-out_.y, out_.x) * .75 - out_ * (.35 + .5 * noise(w.xz * .05));
        vec2 slope = vec2(wave(w.xz + vec2(.3, 0.)) - a, wave(w.xz + vec2(0., .3)) - a) * .33;
        float close_ = (1. - smoothstep(40., 110., far)) * still;
        if (close_ > 0.) { float h = carried(w.xz, flow, 2.1); slope += vec2(carried(w.xz + vec2(.12, 0.), flow, 2.1) - h, carried(w.xz + vec2(0., .12), flow, 2.1) - h) * .9 * close_; }
        vec3 n = normalize(vec3(slope.x * calm, 1., slope.y * calm));
        float deep = smoothstep(shore, shore + 34., r + noise(w.xz * .12) * 9. * still);
        vec3 c = mix(vec3(.16,.55,.58), vec3(.09,.24,.45), deep), k = mix(vec3(.05,.17,.26), vec3(.03,.07,.18), deep);
        // light gathered into bright threads over the shallows
        float thread = 1. - abs(2. * carried(w.xz, flow, .95) - 1.);
        c += vec3(.35, .42, .30) * pow(thread, 13.) * (1. - deep) * close_ * .6;
        float f = pow(1. - clamp(dot(n, view), 0., 1.), 3.);
        vec3 seen = pow(max(texture2D(mirror, m.xy / m.w + n.xz * vec2(.10, .16) * (1. - smoothstep(20., 260., far) * .7)).rgb, 0.), vec3(1. / 2.2));
        seen = min(seen, vec3(1.02));
        float real = mirrored * fx[5];
        c = mix(c, mix(vec3(.93,.56,.50), seen, real), mix(f * .78, .13 + f * .8, real)); k = mix(k, mix(vec3(.17,.20,.42), seen, real), mix(f * .7, .16 + f * .75, real));
        c += vec3(1.2, .82, .46) * pow(max(dot(reflect(-sun, n), view), 0.), 70.) * mix(1.1, .35, real) * mix(.3, 1., still);
        k += vec3(.75, .8, .95) * pow(max(dot(reflect(-normalize(vec3(.5, .42, -.75)), n), view), 0.), 60.) * .8;
        // foam: a line that comes and goes with the swell, torn into lace by the current
        float edge = noise(w.xz * .35) * 2.2, swell = sin((r - shore + edge) * 1.35 - time * 1.05);
        float lace = smoothstep(.42, .8, 1. - abs(2. * carried(w.xz, flow, 1.7) - 1.)) * .7 + .3 * noise(w.xz * 5.);
        float line = smoothstep(.45, .96, swell) * (1. - smoothstep(shore + 1., shore + 11., r)) * lace;
        line = max(line, (1. - smoothstep(shore + .9, shore + 2.6 + edge * .5, r)) * (.35 + .65 * lace)) * still;
        c = mix(c, vec3(1., .95, .9), line * .85); k = mix(k, vec3(.45, .52, .7), line * .6);
        vec3 col = pow(mix(c, k, night), vec3(2.2));
        gl_FragColor = vec4(mix(col, haze + shaft(w), smoothstep(120., 440., far)), 1.);
        #include <colorspace_fragment>
      }`,
  });

/** Soft round lights at the lamps, for screens where bloom is off as well. */
export const haloMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, px: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float px; varying float f; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); f = 1. - smoothstep(60., 160., -p.z); p.z += .5; gl_Position = projectionMatrix * p; gl_PointSize = min(200., px * 2.6 / -p.z); }',
    fragmentShader: 'uniform float night, deep, fx[10]; varying float f; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1., .66, .3), vec3(.35, .9, 1.), deep) * fx[9] * pow(max(0., 1. - d), 2.4) * mix(.22, .75, night) * f, 1.); }',
  });

export const beamMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float t; varying vec3 n, v; void main(){ t = uv.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float t; varying vec3 n, v; uniform float night, deep, fx[10]; void main(){ float e = pow(abs(dot(normalize(n), v)), 1.6); gl_FragColor = vec4(mix(vec3(1., .82, .5), vec3(.45, .95, 1.), deep) * e * pow(max(t, 0.), 1.8) * mix(.10, .42, night) * fx[8], 1.); }',
  });

/** Dust in the dusk light, fireflies at night. */
export const moteMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, px: { value: 1 }, at: { value: new THREE.Vector3() } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float time, px; uniform vec3 at; varying float f; attribute float seed;
      void main(){ vec3 p = position + vec3(sin(time*.3+seed*40.), sin(time*.5+seed*70.)*.7, cos(time*.27+seed*50.)) * 1.6;
        p.xz = mod(p.xz - at.xz + 22., 44.) - 22. + at.xz; p.y += at.y; // a cloud that follows the player
        vec4 q = viewMatrix * vec4(p, 1.); f = (.35 + .65 * pow(.5 + .5 * sin(time * (1. + seed) + seed * 90.), 2.)) * (1. - smoothstep(16., 22., -q.z));
        gl_Position = projectionMatrix * q; gl_PointSize = min(26., px * (.05 + .05 * seed) / -q.z); }`,
    fragmentShader: 'uniform float night, fx[10]; varying float f; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(fx[7] * mix(vec3(1., .75, .5) * .45, vec3(.85, 1., .4) * 1.3, night) * pow(max(0., 1. - d), 2.) * f, 1.); }',
  });

/**
 * Bubbles. `rise` is how far they climb before they start again; without it they
 * drift past the player wherever he is.
 */
export const bubbleMaterial = (rise = 0) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, px: { value: 1 }, at: { value: new THREE.Vector3() }, rise: { value: rise } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float time, px, rise; uniform vec3 at; varying float f; attribute float seed;
      void main(){ vec3 p = position; float t = time * (.5 + seed);
        if (rise > 0.) { float u = fract(time * (.16 + .1 * seed) + seed * 57.); p.y += u * rise; p.x += sin(t * 5. + seed * 60.) * .3 * (1. + u); p.z += cos(t * 4.3 + seed * 31.) * .3 * (1. + u); f = smoothstep(0., .04, u) * (1. - smoothstep(.8, 1., u)); }
        else { p.x += sin(t * 1.3 + seed * 40.) * .4; p.xz = mod(p.xz - at.xz + 22., 44.) - 22. + at.xz; p.y = mod(position.y * 4. + t * 1.6 - at.y + 10., 24.) - 10. + at.y; f = 1.; }
        vec4 q = viewMatrix * vec4(p, 1.); f *= smoothstep(1.5, 4., -q.z) * (1. - smoothstep(40., 75., -q.z));
        gl_Position = projectionMatrix * q; gl_PointSize = min(60., px * (rise > 0. ? .16 + .34 * seed * seed : .04 + .12 * seed * seed) / -q.z); }`,
    fragmentShader: /* glsl */ `uniform float night, fx[10]; varying float f; void main(){ vec2 p = (gl_PointCoord - .5) * 2.; float d = length(p); if (d > 1.) discard;
      float rim = smoothstep(.45, .92, d) * (1. - smoothstep(.92, 1., d)), glint = smoothstep(.34, .05, length(p - vec2(-.35, -.4)));
      gl_FragColor = vec4(mix(vec3(.75, 1., 1.), vec3(.3, .6, .75), night), (rim * .6 + glint * .9 + .07) * f * fx[7]);
      #include <colorspace_fragment>
    }`,
  });

/** Shafts of light standing in the water. */
export const shaftMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 u; varying float far; attribute float seed; varying float s; void main(){ u = uv; s = seed; vec4 p = modelViewMatrix * vec4(position, 1.); far = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec2 u; varying float far, s; uniform float night, time, fx[10]; void main(){ float e = pow(max(sin(u.x * 3.1416), 0.), 2.) * smoothstep(0., .35, u.y) * (.55 + .45 * sin(time * .5 + s * 40.)) * (.7 + .3 * sin(u.x * 22. + time * .7 + s * 9.)); gl_FragColor = vec4(vec3(.35, .8, .75) * e * .13 * (1. - night * .8) * smoothstep(4., 16., far) * (1. - smoothstep(60., 110., far)) * fx[8], 1.); }',
  });

/** Spray and mist along the sea wall: soft puffs that rise, drift and thin out. */
export const mistMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, px: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float time, px, fx[10]; attribute float seed; varying float f, drop; varying vec3 w;
      void main(){ float t = fract(time * (.10 + .07 * seed) + seed * 37.), s = fract(seed * 91.7); drop = step(.7, s);
        vec3 p = position; vec2 o = normalize(p.xz);
        if (drop > .5) { t = fract(time * (.45 + .2 * seed) + seed * 37.); p.xz += o * (s - .8) * 3.; p.y += (3.2 + seed * 1.6) * t - 5. * t * t; } // thrown up by a wave, and falling
        else { p.y += t * (1.6 + seed * 1.6); p.xz += vec2(-o.y, o.x) * (t - .5) * 5. - o * t * 1.6; }
        w = p; vec4 q = viewMatrix * vec4(p, 1.); float d = -q.z;
        f = sin(t * 3.1416) * fx[7] * smoothstep(1.5, 7., d);
        gl_Position = projectionMatrix * q; gl_PointSize = min(px * .5, px * mix(4.4 + 3. * t, .10 + .10 * seed, drop) / max(d, .1)); }`,
    fragmentShader: /* glsl */ `
      varying float f, drop; varying vec3 w; uniform float night; uniform vec3 haze, sun;
      void main(){ float d = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - d), 1.6);
        float s = pow(max(dot(normalize(w - cameraPosition), sun), 0.), 4.);
        vec3 c = mix(mix(vec3(.92, .72, .66), vec3(1.15, .8, .5), s), vec3(.16, .2, .38), night);
        gl_FragColor = vec4(mix(c, c * 1.2, drop), a * f * mix(.30, .85, drop));
        #include <colorspace_fragment>
      }`,
  });

/** Grass and flowers: a few flat cards each, with everything between the blades cut away. */
export const cardMaterial = (cut: THREE.Texture) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, cut: { value: cut } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 at; varying vec2 u; varying vec3 w, tint; varying float sunny; uniform float time, fx[10];
      void main(){ float r = fract(at.z * 7.31), kind = floor(r * 4.); u = vec2((uv.x + kind) / 4., uv.y); sunny = at.w;
        float far = length(cameraPosition.xz - at.xy), k = fx[4] * (1. - smoothstep(46., 60., far)) * (.75 + .6 * fract(at.z * 3.7));
        float s = sin(at.z), c = cos(at.z); vec3 p = position * k; p.xz = mat2(c, s, -s, c) * p.xz;
        float bend = uv.y * uv.y; p.x += sin(time * 1.7 + at.x * .6 + at.y * .4) * .09 * bend; p.z += cos(time * 1.3 + at.y * .7) * .07 * bend;
        w = p + vec3(at.x, 0., at.y); tint = mix(vec3(.30, .38, .10), vec3(.62, .50, .20), fract(at.z * 13.7));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec2 u; varying vec3 w, tint; varying float sunny; uniform sampler2D cut; ${LIGHT}
      void main(){ vec4 t = texture2D(cut, u); if (t.a < .4) discard;
        vec3 a = mix(tint * (.35 + .9 * u.y), t.rgb, step(.12, max(t.r, max(t.g, t.b)) - min(t.r, min(t.g, t.b))));
        vec3 day = mix(vec3(.42, .40, .56), vec3(1.5, 1.06, .74), sunny);
        gl_FragColor = vec4(fogged(a * mix(day, day * vec3(.075, .115, .29) + vec3(.10, .07, .04), night), w), 1.);
        #include <colorspace_fragment>
      }`,
  });

/** Four plants in a row, drawn once: two grasses, a fern and a poppy. */
export function cutouts() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  let r = 5;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const blade = (x: number, lean: number, h: number, wide: number) => {
    g.beginPath();
    g.moveTo(x - wide, 256);
    g.quadraticCurveTo(x - wide + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h);
    g.quadraticCurveTo(x + wide + lean * 0.3, 256 - h * 0.6, x + wide, 256);
    g.fill();
  };
  g.fillStyle = '#808080';
  for (let i = 0; i < 26; i++) blade(40 + rnd() * 176, (rnd() - 0.5) * 90, 90 + rnd() * 150, 4 + rnd() * 3);
  for (let i = 0; i < 15; i++) blade(256 + 60 + rnd() * 136, (rnd() - 0.5) * 110, 130 + rnd() * 115, 6 + rnd() * 4);
  for (let i = 0; i < 7; i++) { // fern: leaflets down both sides of a bent stem
    const lean = (i - 3) * 34;
    for (let k = 2; k < 15; k++) {
      const t = k / 15;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(640 + lean * t * t + s * 11 * (1 - t), 256 - t * (225 - Math.abs(lean) * 0.7), 15 * (1.1 - t), 4.5, s * -0.5, 0, 7);
        g.fill();
      }
    }
    g.lineWidth = 3;
    g.strokeStyle = '#808080';
    g.beginPath(); g.moveTo(640, 256); g.quadraticCurveTo(640, 150, 640 + lean, 31 + Math.abs(lean) * 0.7); g.stroke();
  }
  for (let i = 0; i < 9; i++) blade(768 + 70 + rnd() * 116, (rnd() - 0.5) * 60, 60 + rnd() * 70, 5);
  for (let i = 0; i < 5; i++) {
    const x = 768 + 50 + i * 39, y = 40 + rnd() * 70;
    g.strokeStyle = '#808080';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(896 + (i - 2) * 12, 256); g.quadraticCurveTo(x, 170, x, y); g.stroke();
    g.fillStyle = i % 2 ? '#e8452f' : '#f2a53a';
    for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 10, y + Math.sin(k * 1.257) * 10, 10, 0, 7); g.fill(); }
    g.fillStyle = '#808080';
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Where the desk lamp's light falls, for the things that are not baked. */
const DESK = /* glsl */ `
  vec3 desk(vec3 a, vec3 n, vec3 w){
    vec3 day = vec3(.50, .45, .46) + vec3(.85, .64, .44) * max(dot(n, KEY), 0.);
    vec3 to = vec3(-30., 46., -15.) - w; float l = length(to); vec3 lamp = vec3(1.) * max(dot(n, to / l), 0.) * 1100. / (l * l) + .05;
    return dusk(a, day, lamp); }`;

/** Keycaps. `key` holds the number of the key, and the place on it in the frame of its letter. */
export const keyMaterial = (letters: THREE.Texture, down: Float32Array, hits: THREE.Vector3[], travel: number) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, letters: { value: letters }, down: { value: down }, hits: { value: hits } },
    vertexShader: /* glsl */ `
      attribute vec3 key, hue; varying vec3 c, w, n; varying vec2 u; varying float low, cap; uniform float down[${down.length}];
      void main(){ c = hue; u = key.yz; cap = key.x; n = normal; vec3 p = position; low = p.y; p.y -= down[int(key.x + .5)] * ${travel.toFixed(2)}; w = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec3 c, w, n; varying vec2 u; varying float low, cap; uniform sampler2D letters; uniform vec3 hits[6]; ${LIGHT}${DESK}
      void main(){
        vec3 a = c; float id = floor(cap + .5); vec2 e = step(abs(u - .5), vec2(.49));
        float ink = texture2D(letters, (vec2(mod(id, 8.), floor(id / 8.)) + u) / 8.).r * e.x * e.y * smoothstep(.8, .95, n.y); float pale = step(.5, dot(c, vec3(.3, .6, .1)));
        a = mix(a, mix(vec3(.95), vec3(.03, .04, .09), pale), ink);
        vec3 col = desk(a, normalize(n), w) * mix(.45, 1., smoothstep(.82, 1.5, low));
        vec3 rgb = .5 + .5 * cos(6.283 * (w.x * .018 - time * .16 + vec3(0., .33, .67)));
        col += rgb * (1. - smoothstep(.82, 1.35, low)) * mix(.35, .8, night); // light from underneath
        col += (mix(vec3(.9), rgb, .5) * ink * .55 * night) * (1. - pale) + rgb * ink * pale * .3 * night;
        gl_FragColor = vec4(fogged(col, w), 1.);
        #include <colorspace_fragment>
      }`,
  });

/** The light under the keys: a slow rainbow, and a ripple from each key he lands on. */
export const glowPadMaterial = (hits: THREE.Vector3[]) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, hits: { value: hits } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `
      varying vec3 w; uniform float time, night; uniform vec3 hits[6];
      void main(){
        vec3 rgb = .5 + .5 * cos(6.283 * (w.x * .018 - time * .16 + vec3(0., .33, .67))); float k = mix(.55, .95, night);
        for (int i = 0; i < 6; i++) { float t = time - hits[i].z, r = length(w.xz - hits[i].xy); k += 2.2 * exp(-abs(r - t * 24.) * .7) * exp(-t * 2.6) * step(0., t); }
        gl_FragColor = vec4(rgb * rgb * k, 1.);
        #include <colorspace_fragment>
      }`,
  });
