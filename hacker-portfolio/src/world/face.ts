/** The mascot's eyes: moon phases drawn on his visor, one shape and colour per mood. */
import * as THREE from 'three';

export type Mood = 'neutral' | 'happy' | 'curious' | 'shocked' | 'scared' | 'angry';
const COLOR: Record<Mood, string> = { neutral: '#6cbdf5', happy: '#ffb22e', curious: '#5fe08a', shocked: '#ff8a2e', scared: '#a88bff', angry: '#ff3322' };

export function createFace() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.flipY = false; // as glTF expects
  // Added to the black glass behind it, so the visor keeps its reflections.
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  material.color.setScalar(1.25);

  let mood: Mood = 'neutral';
  let until = 0;
  let last = '';
  let blinkAt = 2;

  function eye(side: number, open: number, lookX: number, lookY: number) {
    const x = S / 2 + side * 108 + lookX * 16, y = S / 2 + 4 + lookY * 10;
    g.save();
    g.translate(x, y);
    g.scale(1, open);
    g.fillStyle = COLOR[mood];
    g.shadowColor = COLOR[mood];
    g.shadowBlur = 34;
    g.beginPath();
    if (mood === 'happy') { // crescents
      g.arc(0, 18, 66, Math.PI * 1.02, Math.PI * 1.98);
      g.quadraticCurveTo(0, -58, -65, 14);
    } else if (mood === 'curious') { // one half shut
      if (side < 0) { g.arc(0, -12, 54, 0.05, Math.PI - 0.05); g.closePath(); } else g.ellipse(0, 0, 58, 72, 0, 0, 7);
    } else if (mood === 'shocked') { // rings
      g.arc(0, 0, 62, 0, 7);
      g.arc(0, 0, 30, 0, 7, true);
    } else if (mood === 'scared') { // small, tilted outwards
      g.rotate(side * 0.45);
      g.arc(0, -10, 44, -0.12, Math.PI + 0.12);
      g.closePath();
    } else if (mood === 'angry') {
      g.rotate(side * -0.42);
      g.arc(0, -16, 62, 0, Math.PI);
      g.closePath();
    } else { // full moons, flat on top
      g.ellipse(0, 0, 58, 74, 0, -Math.PI * 0.24, Math.PI * 1.24);
      g.closePath();
    }
    g.fill('evenodd');
    g.shadowBlur = 0;
    // a paler middle, as if lit from inside
    g.globalCompositeOperation = 'source-atop';
    const r = g.createRadialGradient(0, 8, 4, 0, 8, 80);
    r.addColorStop(0, 'rgba(255,255,255,.26)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(-90, -90, 180, 180);
    g.restore();
  }

  return {
    material,
    /** Shows a mood for some seconds. */
    feel(m: Mood, seconds: number, now: number) { mood = m; until = now + seconds; },
    mood: () => mood,
    /** `rest` is the mood to fall back to. */
    update(now: number, rest: Mood, lookX: number, lookY: number) {
      if (now > until) mood = rest;
      if (now > blinkAt + 0.16) blinkAt = now + 2 + Math.random() * 4;
      const open = now > blinkAt ? 0.12 + 0.88 * Math.abs((now - blinkAt) / 0.08 - 1) : 1;
      const x = Math.round(lookX * 10) / 10, y = Math.round(lookY * 10) / 10;
      const id = `${mood}${open.toFixed(1)}${x}${y}`;
      if (id === last) return;
      last = id;
      g.clearRect(0, 0, S, S);
      eye(-1, open, x, y);
      eye(1, open, x, y);
      // the window's glint
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255,255,255,.2)';
      g.beginPath();
      g.moveTo(178, 122); g.lineTo(268, 116); g.lineTo(262, 142); g.lineTo(170, 150);
      g.closePath();
      g.fill();
      g.globalCompositeOperation = 'source-over';
      texture.needsUpdate = true;
    },
  };
}
