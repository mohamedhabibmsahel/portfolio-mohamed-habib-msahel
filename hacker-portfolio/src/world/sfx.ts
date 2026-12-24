/** All sound is synthesised, so there is nothing to download. */
import type { Scene } from './cast';

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let white: AudioBuffer | null = null;
let on = true;
let playing = false;
let where: Scene = 'sea'; // the moon has a hum and a slower, lighter tune, the desk a quiet room, the reef a deep rumble

function tone(from: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out!);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, gain: number, from: number, to: number, q = 1) {
  if (!ctx || !on) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = white;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out!);
  s.start(t, Math.random() * 2, dur);
}

/** Waves, now and then a gull, and a slow tune picked on a few strings. */
function ambience() {
  if (!ctx || playing) return;
  playing = true;
  for (const [freq, gain, rate] of where === 'space' ? [[130, 0.07, 0.05], [240, 0.03, 0.08]] : where === 'room' ? [[180, 0.03, 0.04]] : where === 'deep' ? [[110, 0.16, 0.07], [260, 0.05, 0.13]] : [[420, 0.05, 0.11], [900, 0.022, 0.17]]) {
    const s = ctx.createBufferSource();
    s.buffer = white;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    const l = ctx.createOscillator();
    const d = ctx.createGain();
    l.frequency.value = rate;
    d.gain.value = gain * 0.75;
    l.connect(d).connect(g.gain);
    s.connect(f).connect(g).connect(out!);
    s.start();
    l.start();
  }
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.42;
  const fb = ctx.createGain();
  fb.gain.value = 0.38;
  echo.connect(fb).connect(echo);
  fb.connect(out!);
  // D hijaz, wandering by small steps
  const scale = where === 'deep' ? [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392, 440, 523.3, 587.3, 698.5] : where === 'room' ? [174.6, 196, 220, 261.6, 293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 784] : where === 'space' ? [220, 246.9, 293.7, 329.6, 370, 440, 493.9, 587.3, 659.3, 740, 880, 987.8] : [146.8, 155.6, 185, 196, 220, 233.1, 261.6, 293.7, 311.1, 370, 392, 440];
  let at = 4;
  const pluck = (hz: number, t: number, v: number) => {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    const f = ctx!.createBiquadFilter();
    o.type = 'triangle';
    o.frequency.value = hz;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(hz * 7, t);
    f.frequency.exponentialRampToValueAtTime(hz * 1.5, t + 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    o.connect(f).connect(g);
    g.connect(out!);
    g.connect(echo);
    o.start(t);
    o.stop(t + 1.6);
  };
  let bar = 0;
  const phrase = () => {
    if (ctx!.state === 'running' && !document.hidden && on) {
      const t = ctx!.currentTime + 0.05;
      if (bar % 2 === 0) pluck(73.4, t, 0.05);
      const beats = [0, 0.38, 0.57, 0.95, 1.52, 1.9].filter(() => Math.random() < 0.62);
      for (const b of beats) {
        at = Math.min(11, Math.max(0, at + Math.round((Math.random() - 0.5) * 4)));
        pluck(scale[at], t + b, 0.028);
      }
      if (where === 'sea' && Math.random() < 0.14) sfx.gull();
      if (where === 'deep' && Math.random() < 0.16) sfx.whale();
    }
    bar++;
    timer = window.setTimeout(phrase, bar % 4 === 3 ? 4600 : 2280);
  };
  phrase();
}
let timer = 0;

export const sfx = {
  /** Browsers only allow audio after a click or key press, so call this from one. */
  unlock() {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        out = ctx.createGain();
        out.connect(ctx.destination);
        white = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
        const d = white.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      void ctx.resume();
      ambience();
    } catch { /* no audio here */ }
  },
  /** Call before `unlock`. */
  scene(kind: typeof where) { where = kind; },
  enable(v: boolean) { on = v; if (out && ctx) out.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.05); },
  stop() { clearTimeout(timer); void ctx?.close(); ctx = null; playing = false; },
  jump() { tone(230, 480, 0.16, 0.05, 'triangle'); },
  flap() { noise(0.22, 0.1, 500, 1400); tone(330, 620, 0.16, 0.04, 'triangle'); },
  land(k: number) { tone(130, 48, 0.16, 0.05 + k * 0.1); noise(0.12, 0.03 + k * 0.04, 500, 150); },
  step(wood: boolean) { noise(0.05, 0.035, wood ? 380 : 900, wood ? 200 : 500, 2); if (wood) tone(150, 100, 0.05, 0.02); },
  key(big: boolean) { noise(0.035, 0.12, 2600, 1500, 1.4); tone(big ? 130 : 185, big ? 70 : 105, 0.07, 0.07, 'triangle'); },
  click() { noise(0.02, 0.12, 3800, 2600, 2); tone(900, 500, 0.03, 0.03, 'square'); },
  hook() { noise(0.45, 0.14, 700, 3800); tone(900, 1500, 0.07, 0.03, 'square'); },
  wing() { noise(0.2, 0.045, 260, 620); },
  warp() { tone(1400, 180, 0.22, 0.06, 'triangle'); tone(180, 1500, 0.26, 0.05, 'sine', 0.2); noise(0.45, 0.06, 5200, 700, 3); },
  clink() { tone(2100, 1900, 0.18, 0.03, 'triangle'); tone(3150, 2900, 0.12, 0.015, 'sine', 0.01); },
  splash() { noise(0.6, 0.2, 1600, 300); },
  arrive() { tone(523, 523, 0.22, 0.045, 'triangle'); tone(784, 784, 0.35, 0.045, 'triangle', 0.09); },
  token() { [659, 880, 1109, 1319].forEach((f, i) => tone(f, f, 0.3, 0.04, 'triangle', i * 0.07)); },
  /** A bug nearby, `k` from 0 far to 1 close. */
  chirp(k: number) { for (const d of [0, 0.06, 0.12]) tone(2300 + k * 500, 2700 + k * 500, 0.04, 0.004 + k * 0.012, 'triangle', d); },
  bug() { tone(900, 1900, 0.16, 0.05, 'triangle'); tone(1319, 1319, 0.35, 0.045, 'triangle', 0.14); tone(1760, 1760, 0.4, 0.035, 'triangle', 0.22); },
  /** The hoops climb a scale. */
  hoop(i: number) { const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i % 10] / 12); tone(f, f, 0.3, 0.05, 'triangle'); tone(f * 2, f * 2, 0.4, 0.025, 'sine', 0.05); },
  boing() { tone(170, 620, 0.22, 0.05, 'triangle'); tone(340, 900, 0.16, 0.02, 'sine', 0.03); },
  right() { [659, 988].forEach((f, i) => tone(f, f, 0.3, 0.045, 'triangle', i * 0.09)); },
  wrong() { tone(240, 150, 0.28, 0.05, 'triangle'); },
  finale() { [440, 554, 659, 880, 1109, 1319].forEach((f, i) => tone(f, f, 0.6, 0.045, 'triangle', i * 0.11)); },
  knock(kind: string, k: number) {
    if (kind === 'Ball') tone(190, 90, 0.12, 0.05 + k * 0.08);
    else if (kind === 'Cone') noise(0.07, 0.04 + k * 0.06, 700, 300, 2);
    else { tone(kind === 'Letter' ? 260 : 170, 110, 0.09, 0.03 + k * 0.08, 'triangle'); noise(0.06, 0.03 + k * 0.06, 900, 300, 2); }
  },
  honk(big: boolean) { for (const d of [0, 0.2]) { tone(big ? 220 : 392, big ? 218 : 390, 0.14, 0.03, 'square', d); tone(big ? 277 : 494, big ? 275 : 492, 0.14, 0.02, 'square', d); } },
  ping() { tone(1180, 1150, 0.7, 0.05); tone(1180, 1150, 0.6, 0.02, 'sine', 0.35); },
  whale() { tone(190, 330, 1.3, 0.03); tone(330, 150, 1.6, 0.03, 'sine', 1.25); },
  stroke() { noise(0.3, 0.06, 420, 170); },
  bubble() { for (const d of [0, 0.07, 0.15]) { const f = 380 + Math.random() * 500; tone(f, f * 1.9, 0.07, 0.018, 'sine', d); } },
  meow() { tone(520, 880, 0.14, 0.035, 'sawtooth'); tone(880, 460, 0.3, 0.035, 'sawtooth', 0.13); },
  gull() { for (const d of [0, 0.26, 0.48]) tone(1500, 980, 0.18, 0.008, 'sawtooth', d); },
};
