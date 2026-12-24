/**
 * Shafts of sunlight. The bright sky round the sun is smeared away from it at a
 * quarter of the size, so whatever stands in front of the sun leaves a dark
 * streak through the haze. The result is added to the picture before the bloom.
 */
import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

const VERTEX = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1., 1.); }';

/**
 * Runs before the bloom. A single pixel that is not a number would be blurred
 * over the whole picture and blank it, so such pixels are painted out here.
 */
export class CleanPass extends Pass {
  private quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { picture: { value: null } },
    vertexShader: VERTEX, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 u; uniform sampler2D picture; void main(){ vec3 c = texture2D(picture, u).rgb;
      if (any(isnan(c)) || any(isinf(c))) c = vec3(.3, .18, .2);
      gl_FragColor = vec4(clamp(c, 0., 12.), 1.); }`,
  }));

  render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    (this.quad.material as THREE.ShaderMaterial).uniforms.picture.value = read.texture;
    renderer.setRenderTarget(write);
    this.quad.render(renderer);
  }

  dispose() { (this.quad.material as THREE.Material).dispose(); this.quad.dispose(); }
}

export class RaysPass extends Pass {
  private small = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  private at = new THREE.Vector3();
  private ahead = new THREE.Vector3();
  private smear = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { picture: { value: null }, at: { value: new THREE.Vector2() }, aspect: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      varying vec2 u; uniform sampler2D picture; uniform vec2 at; uniform float aspect;
      void main(){ vec2 step_ = (at - u) / 30.; vec3 sum = vec3(0.); float w = 1.;
        vec2 p = u + step_ * fract(sin(dot(u, vec2(12.9898, 78.233))) * 43758.5);
        for (int i = 0; i < 30; i++) { vec3 c = texture2D(picture, p).rgb; vec2 d = (p - at) * vec2(aspect, 1.);
          sum += min(c, vec3(1.6)) * step(at.y - .12, p.y) * smoothstep(.7, 1.3, dot(c, vec3(.4, .5, .1))) * (1. - smoothstep(.05, .42, length(d))) * w; w *= .972; p += step_; }
        gl_FragColor = vec4(sum / 30., 1.); }`,
  }));
  private add = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { light: { value: this.small.texture }, amount: { value: 1 } },
    vertexShader: VERTEX, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false,
    fragmentShader: 'varying vec2 u; uniform sampler2D light; uniform float amount; void main(){ gl_FragColor = vec4(texture2D(light, u).rgb * vec3(1., .74, .46) * amount, 1.); }',
  }));

  constructor(private camera: THREE.PerspectiveCamera, private sun: THREE.Vector3, private amount: () => number) {
    super();
    this.needsSwap = false;
  }

  setSize(w: number, h: number) { this.small.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); }

  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const facing = this.camera.getWorldDirection(this.ahead).dot(this.sun);
    const amount = this.amount() * THREE.MathUtils.smoothstep(facing, 0.35, 0.8);
    if (amount < 0.01) return;
    this.at.copy(this.camera.position).addScaledVector(this.sun, 100).project(this.camera);
    const smear = (this.smear.material as THREE.ShaderMaterial).uniforms;
    smear.picture.value = read.texture;
    smear.at.value.set(this.at.x * 0.5 + 0.5, this.at.y * 0.5 + 0.5);
    smear.aspect.value = this.camera.aspect;
    (this.add.material as THREE.ShaderMaterial).uniforms.amount.value = amount;
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.small);
    this.smear.render(renderer);
    renderer.setRenderTarget(read);
    this.add.render(renderer);
    renderer.autoClear = clear;
  }

  dispose() {
    this.small.dispose();
    for (const q of [this.smear, this.add]) { (q.material as THREE.Material).dispose(); q.dispose(); }
  }
}
