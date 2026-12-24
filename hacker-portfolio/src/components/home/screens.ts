/**
 * What runs on the devices: small working versions of the real apps, drawn on a
 * canvas. Layout, colours and labels follow the apps' own source; every name and
 * number is made up, because the real screens show a client's data.
 *
 * Each screen is drawn in its own units, reacts to a tap, and has one action the
 * page can trigger with a button.
 */
export interface Screen {
  w: number;
  h: number;
  draw(g: CanvasRenderingContext2D, dt: number): void;
  tap(x: number, y: number): void;
  act(): void;
  hover?(x: number, y: number): void;
}
type Art = 'notebook' | 'pencils' | 'bag' | 'globe';

const W = 390, H = 844;
const FONT = '"Instrument Sans Variable", Arial, sans-serif';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const inside = (x: number, y: number, r: readonly number[]) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];

// line icons on a 24 unit grid
const ICONS = {
  home: 'M3 11 12 4l9 7M6 9.5V20h12V9.5', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', heart: 'M12 20C5 15 3 12 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1C21 12 19 15 12 20z',
  bag: 'M5 8h14l1 12H4zM8.500 8a3.500 3.500 0 0 1 7 0', user: 'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 20c1-4 4-6 8-6s7 2 8 6', search: 'M4 10.500a6.500 6.500 0 1 0 13 0 6.500 6.500 0 1 0-13 0M15.500 15.500 21 21',
  tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', card: 'M3 6h18v12H3zM3 10h18', store: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16', pin: 'M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11zM9.500 10a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0', check: 'M5 12.500l5 5L19.500 7',
  clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l3.500 2', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', leaf: 'M5 19C4 10 10 5 20 4c0 10-5 16-13 13M5 19c2-4 5-7 9-9',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', cloud: 'M7 18a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1A3.500 3.500 0 0 1 17 18z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', chat: 'M4 5h16v11H10l-4 4v-4H4z', plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7',
} as const;
const paths = new Map<string, Path2D>();

function pen(g: CanvasRenderingContext2D) {
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.min(r, Math.max(0, w) / 2, Math.max(0, h) / 2)); g.fill(); };
  const edge = (x: number, y: number, w: number, h: number, r: number, color: string, width = 1) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); };
  const text = (s: string, x: number, y: number, size: number, color: string, weight = 500, align: CanvasTextAlign = 'left') => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); return g.measureText(s).width; };
  const dot = (x: number, y: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); };
  const icon = (name: keyof typeof ICONS, cx: number, cy: number, size: number, color: string, width = 1.8) => {
    if (!paths.has(name)) paths.set(name, new Path2D(ICONS[name]));
    g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / 24, size / 24);
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.stroke(paths.get(name)!); g.restore();
  };
  const star = (cx: number, cy: number, r: number, color: string) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * .45 : r; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.fill(); };
  const bars = (x: number, y: number, w: number, h: number, color: string, seed = 7) => { g.fillStyle = color; let n = seed, at = x; while (at < x + w - 5) { n = (n * 73 + 41) % 101; const b = 1.4 + (n % 4) * 1.3; g.fillRect(at, y, b, h); at += b + 1.8 + (n % 3) * 1.1; } };
  const status = (color: string) => { text('9:41', 40, 38, 16, color, 640); box(317, 26, 24, 12, 4, color); box(301, 26, 3, 12, 1, color); box(295, 30, 3, 8, 1, color); box(289, 33, 3, 5, 1, color); };
  return { box, edge, text, dot, icon, star, bars, status };
}
type Pen = ReturnType<typeof pen>;

/** The products on the shelf are drawings too. */
function art(g: CanvasRenderingContext2D, p: Pen, kind: Art, cx: number, cy: number, s: number) {
  g.save(); g.translate(cx, cy); g.scale(s, s);
  if (kind === 'notebook') {
    g.rotate(-.1); p.box(-34, -46, 74, 96, 8, '#1f4fd0'); p.box(-38, -48, 74, 96, 8, '#2f6bff'); p.box(-38, -48, 13, 96, 5, '#1c3f9c'); p.box(-12, -30, 38, 22, 4, '#fff'); p.box(-6, -23, 24, 3, 1, '#a9bdf0'); p.box(18, -48, 6, 100, 1, '#ffb238');
  } else if (kind === 'pencils') {
    [['#e0140c', -.3, -20], ['#ffb238', -.06, 0], ['#1e9e6a', .2, 20]].forEach(([c, a, x]) => { g.save(); g.translate(x as number, 6); g.rotate(a as number); p.box(-7, -34, 14, 76, 2, c as string); p.box(-2, -34, 4, 76, 0, 'rgba(255,255,255,.28)'); g.fillStyle = '#f1d3a8'; g.beginPath(); g.moveTo(-7, -34); g.lineTo(0, -54); g.lineTo(7, -34); g.fill(); g.fillStyle = c as string; g.beginPath(); g.moveTo(-2.500, -47); g.lineTo(0, -54); g.lineTo(2.500, -47); g.fill(); g.restore(); });
  } else if (kind === 'bag') {
    p.edge(-14, -56, 28, 26, 12, '#7c1712', 6); p.box(-38, -44, 76, 94, 26, '#c3241c'); p.box(-28, 2, 56, 38, 12, '#a51b14'); p.box(-28, 8, 56, 4, 2, '#ffb238'); p.box(-3, 8, 6, 14, 3, '#ffb238'); p.box(-30, -24, 60, 3, 1, '#8b1711');
  } else {
    p.box(-26, 44, 52, 8, 4, '#17131b'); p.box(-3, 32, 6, 14, 1, '#17131b'); p.dot(0, -4, 38, '#3aa0e8'); g.save(); g.beginPath(); g.arc(0, -4, 38, 0, 7); g.clip(); g.fillStyle = '#57bd6b'; g.beginPath(); g.ellipse(-16, -16, 18, 13, .5, 0, 7); g.ellipse(-6, 14, 9, 16, -.3, 0, 7); g.ellipse(24, -2, 13, 20, .2, 0, 7); g.fill(); p.dot(14, 10, 44, 'rgba(10,30,80,.12)'); g.restore();
    g.strokeStyle = '#ffb238'; g.lineWidth = 4; g.beginPath(); g.arc(0, -4, 45, -1.1, 1.75); g.stroke();
  }
  g.restore();
}

export type ScreenId = 'librairie_bosphore' | 'bosphore_statistics' | 'bosphore_dispatching' | 'bosphore_rh' | 'visites_equipe' | 'inventory_scanner' | 'pos_finance';

export function createScreens(lang: string): Record<ScreenId, Screen> {
  const L = (fr: string, en: string) => (lang === 'fr' ? fr : en);
  const num = (v: number) => Math.round(v).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US').replace(/\u202f/g, '\u00a0');

  // ── Librairie Le Bosphore: red stage, white sheet, stationery ─────────────
  const shop = ((): Screen => {
    const RED = '#d72326', INK = '#191918', GREY = '#6f6b67', WARM = '#f7f6f5';
    const goods: { art: Art; name: string; price: number; was?: number; at: number[] }[] = [
      { art: 'notebook', name: L('Cahier A5 ligné', 'A5 lined notebook'), price: 7.9, was: 9.9, at: [20, 424] },
      { art: 'pencils', name: L('Crayons, lot de 12', 'Pencils, set of 12'), price: 12.5, at: [201, 424] },
      { art: 'bag', name: L('Sac à dos', 'School backpack'), price: 64, was: 80, at: [20, 660] },
      { art: 'globe', name: L('Globe 20 cm', 'Globe, 20 cm'), price: 39, at: [201, 660] },
    ];
    const cart = [0, 0, 0, 0];
    let next = 0, bump = 0, note = 0, sheet = 0, open = false, shown = 0;
    let flights: { i: number; t: number }[] = [];
    const count = () => cart.reduce((a, b) => a + b, 0), total = () => cart.reduce((a, n, i) => a + n * goods[i].price, 0);
    const add = (i: number) => { if (flights.length < 6) flights.push({ i, t: 0 }); };
    return {
      w: W, h: H,
      act() { open = false; add(next); next = (next + 1) % 4; },
      tap(x, y) {
        if (open) { if (y < 430 || inside(x, y, [24, 744, 342, 56])) { if (y > 700) { cart.fill(0); } open = false; } return; }
        if (y > 762) { if (x > 234 && x < 312) open = true; return; }
        const i = goods.findIndex((q) => inside(x, y, [q.at[0], q.at[1], 169, 226]));
        if (i >= 0) add(i);
      },
      draw(g, dt) {
        const p = pen(g);
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        const red = g.createLinearGradient(0, 0, W, 300); red.addColorStop(0, '#f5333f'); red.addColorStop(1, '#b8161b');
        g.fillStyle = red; g.fillRect(0, 0, W, 306);
        g.globalAlpha = .13; p.icon('tag', 316, 190, 120, '#fff', 1); p.icon('receipt', 226, 96, 54, '#fff', 1.2); g.globalAlpha = 1;
        art(g, p, 'pencils', 318, 158, 1.05);
        p.status('#fff');
        p.icon('grid', 32, 84, 21, '#fff'); p.icon('heart', 356, 84, 22, '#fff');
        p.text(L('Bonjour,', 'Hello,'), 22, 146, 40, '#fff', 420); p.text('Sami', 22, 188, 40, '#fff', 420);
        p.box(20, 212, 350, 50, 25, '#fff'); p.icon('search', 46, 237, 20, INK); p.text(L('Livres, cahiers, stylos…', 'Books, notebooks, pens…'), 68, 242, 15, GREY, 420);
        p.box(0, 284, W, 60, 26, '#fff');
        ([['tag', L('Promos', 'Offers')], ['receipt', L('Commandes', 'Orders')], ['card', L('Ma carte', 'My card')], ['store', L('Magasins', 'Stores')]] as const).forEach(([k, t], i) => { const x = 60 + i * 90; p.box(x - 29, 298, 58, 58, 20, i ? WARM : '#fce9e9'); p.icon(k, x, 327, 24, i ? INK : RED); p.text(t, x, 376, 12.500, INK, 520, 'center'); });
        p.text(L('Rentrée', 'Back to school'), 20, 411, 21, INK, 560);
        goods.forEach((q, i) => {
          const [x, y] = q.at, held = flights.some((f) => f.i === i && f.t < .25);
          p.box(x, y, 169, 162, 24, WARM); art(g, p, q.art, x + 84, y + 84, held ? 1.02 : 1.14);
          if (q.was) { p.box(x + 11, y + 11, 48, 22, 11, RED); p.text('-20%', x + 35, y + 26, 12, '#fff', 640, 'center'); }
          p.dot(x + 145, y + 138, 15, INK); p.icon('plus', x + 145, y + 138, 16, '#fff', 2.400);
          const w = p.text(`${q.price.toFixed(3)} DT`, x + 2, y + 184, 16, q.was ? RED : INK, 640);
          if (q.was) { const k = p.text(q.was.toFixed(3), x + w + 9, y + 184, 12, GREY, 420); p.box(x + w + 9, y + 179, k, 1, 0, GREY); }
          p.text(q.name, x + 2, y + 204, 13.500, INK, 430);
        });
        // tabs
        p.box(0, 762, W, 82, 0, '#fff'); p.box(0, 762, W, 1, 0, '#e0dcd9');
        (['home', 'grid', 'heart', 'bag', 'user'] as const).forEach((k, i) => p.icon(k, 39 + i * 78, 790, i === 3 ? 25 + bump * 7 : 24, i === 0 ? RED : INK, i === 0 ? 2.300 : 1.7));
        [L('Accueil', 'Home'), L('Rayons', 'Shop'), L('Favoris', 'Saved'), L('Panier', 'Cart'), L('Compte', 'Account')].forEach((t, i) => p.text(t, 39 + i * 78, 818, 11, i ? GREY : RED, 540, 'center'));
        if (count()) { p.dot(286, 779, 9.500 + bump * 5, RED); p.text(String(count()), 286, 783, 11, '#fff', 700, 'center'); }
        flights.forEach((f) => {
          f.t += dt * 1.5; const t = ease(f.t), [x, y] = goods[f.i].at;
          art(g, p, goods[f.i].art, x + 84 + (273 - x - 84) * t, y + 84 + (790 - y - 84) * t - Math.sin(t * Math.PI) * 150, 1.14 - t * .9);
          if (f.t >= 1) { cart[f.i]++; bump = 1; note = 1; }
        });
        flights = flights.filter((f) => f.t < 1); bump = near(bump, 0, 6, dt);
        note = Math.max(0, note - dt * .5);
        if (note) { const y = -10 + ease(Math.min(note, 1 - note) * 7) * 76; p.box(75, y, 240, 46, 23, INK); p.icon('check', 102, y + 23, 19, '#7fe0a4', 2.600); p.text(L(`Panier : ${count()} · ${total().toFixed(3)} DT`, `Cart: ${count()} · ${total().toFixed(3)} DT`), 206, y + 28, 15, '#fff', 600, 'center'); }
        sheet = near(sheet, open ? 1 : 0, 9, dt); shown = near(shown, total(), 8, dt);
        if (sheet > .01) {
          g.fillStyle = `rgba(25,25,24,${sheet * .5})`; g.fillRect(0, 0, W, H);
          const y = 430 + (1 - sheet) * 430; p.box(0, y, W, 480, 30, '#fff'); p.box(170, y + 12, 50, 5, 3, '#e0dcd9');
          p.text(L('Votre panier', 'Your cart'), 24, y + 56, 25, INK, 560);
          const lines = goods.map((q, i) => ({ q, n: cart[i] })).filter((l) => l.n);
          lines.forEach(({ q, n }, i) => { const r = y + 80 + i * 46; art(g, p, q.art, 44, r + 18, .34); p.text(`${n} × ${q.name}`, 76, r + 23, 15, INK, 480); p.text((n * q.price).toFixed(3), 366, r + 23, 15, INK, 600, 'right'); });
          if (!lines.length) p.text(L('Ajoutez un article pour commencer.', 'Add a product to get started.'), 24, y + 104, 15, GREY, 430);
          p.text('Total', 24, y + 292, 17, GREY, 480); p.text(`${shown.toFixed(3)} DT`, 366, y + 293, 23, INK, 640, 'right');
          p.box(24, y + 314, 342, 56, 28, INK); p.text(L('Commander', 'Place the order'), 195, y + 348, 16.500, '#fff', 600, 'center');
        }
      },
    };
  })();

  // ── Bosphore Statistics: figures, a curve to read with a finger, stores ───
  const stats = ((): Screen => {
    const BLUE = '#4f8eff', INK = '#0a0f1e', GREY = '#64748b', GREEN = '#0c9d6c';
    const sets = [
      { name: L('Jour', 'Day'), curve: [12, 18, 30, 26, 41, 55, 48, 62, 58, 71, 66, 80], kpi: [8420, 214, 39.3, 6], grow: 4.2, days: (i: number) => `${9 + i}:00`, stores: [82, 64, 51, 38] },
      { name: L('Semaine', 'Week'), curve: [38, 52, 47, 61, 58, 84, 73], kpi: [61350, 1562, 39.300, 8], grow: 8.7, days: (i: number) => (lang === 'fr' ? ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])[i], stores: [94, 78, 55, 47] },
      { name: L('Mois', 'Month'), curve: [40, 44, 39, 52, 60, 57, 66, 62, 74, 70, 82, 91, 86, 96], kpi: [248900, 6310, 39.4, 9], grow: 12.4, days: (i: number) => `${1 + i * 2}`, stores: [98, 71, 68, 52] },
    ];
    let k = 1, cursor = -1, pill = 1;
    const N = 48, line = Array.from({ length: N }, () => 0), kpi = [0, 0, 39, 0], st = [0, 0, 0, 0];
    const sample = (c: number[], u: number) => { const x = u * (c.length - 1), i = Math.min(c.length - 2, x | 0), f = x - i, s = f * f * (3 - 2 * f); return c[i] + (c[i + 1] - c[i]) * s; };
    return {
      w: W, h: H,
      act() { k = (k + 1) % 3; cursor = -1; },
      hover(x, y) { cursor = y > 396 && y < 600 ? clamp((x - 36) / 318) : -1; },
      tap(x, y) { if (inside(x, y, [20, 118, 350, 44])) { k = clamp(Math.floor((x - 20) / 117), 0, 2); cursor = -1; } else this.hover!(x, y); },
      draw(g, dt) {
        const p = pen(g), s = sets[k];
        g.fillStyle = '#f8faff'; g.fillRect(0, 0, W, H); p.status(INK);
        p.text(L('Tableau de bord', 'Dashboard'), 20, 98, 28, INK, 650); p.dot(352, 88, 18, '#e4e8f6'); p.text('S', 352, 94, 15, '#2563eb', 700, 'center');
        pill = near(pill, k, 11, dt); p.box(20, 118, 350, 44, 14, '#e9eefb'); p.box(24 + pill * 114, 122, 114, 36, 11, '#fff');
        sets.forEach((q, i) => p.text(q.name, 81 + i * 114, 146, 14.500, i === k ? INK : GREY, i === k ? 640 : 500, 'center'));
        s.kpi.forEach((v, i) => { kpi[i] = near(kpi[i], v, 7, dt); });
        ([[L('Chiffre d’affaires', 'Total revenue'), `${num(kpi[0])}`, 'TND', BLUE], [L('Ventes', 'Orders'), num(kpi[1]), '', '#9b7aff'], [L('Panier moyen', 'Average basket'), kpi[2].toFixed(1), 'TND', '#00b4e6'], [L('Magasins actifs', 'Active stores'), num(kpi[3]), '', '#00b87a']] as const).forEach(([t, v, u, c], i) => {
          const x = 20 + (i % 2) * 179, y = 178 + (i >> 1) * 98; p.box(x, y, 171, 88, 18, '#fff'); p.edge(x, y, 171, 88, 18, '#e1e7f0');
          p.box(x + 14, y + 17, 8, 8, 3, c); p.text(t, x + 28, y + 26, 12.500, GREY, 500); const w = p.text(v, x + 14, y + 66, 27, INK, 660); if (u) p.text(u, x + 19 + w, y + 66, 12, GREY, 560);
        });
        p.box(20, 380, 350, 236, 20, '#fff'); p.edge(20, 380, 350, 236, 20, '#e1e7f0');
        p.text(L('Évolution du chiffre d’affaires', 'Revenue trend'), 36, 410, 15, INK, 620); p.box(302, 395, 54, 22, 11, '#e5f8f1'); p.text(`+${s.grow}%`, 329, 410, 12, GREEN, 680, 'center');
        const X = (i: number) => 36 + (i / (N - 1)) * 318, Y = (v: number) => 588 - v * 1.35;
        [0, 1, 2].forEach((i) => p.box(36, 588 - i * 58, 318, 1, 0, '#eef2f9'));
        for (let i = 0; i < N; i++) line[i] = near(line[i], sample(s.curve, i / (N - 1)), 6, dt);
        const fill = g.createLinearGradient(0, 440, 0, 588); fill.addColorStop(0, 'rgba(79,142,255,.34)'); fill.addColorStop(1, 'rgba(79,142,255,0)');
        g.beginPath(); g.moveTo(36, 588); line.forEach((v, i) => g.lineTo(X(i), Y(v))); g.lineTo(354, 588); g.fillStyle = fill; g.fill();
        g.beginPath(); line.forEach((v, i) => g.lineTo(X(i), Y(v))); g.strokeStyle = BLUE; g.lineWidth = 3.500; g.lineJoin = 'round'; g.stroke();
        const at = cursor >= 0 ? cursor : .84, i = Math.round(at * (N - 1)), cx = X(i), cy = Y(line[i]);
        p.box(cx - .75, 440, 1.5, 148, 0, 'rgba(10,15,30,.16)'); p.dot(cx, cy, 8, '#fff'); p.dot(cx, cy, 5.500, BLUE);
        const bx = clamp(cx - 52, 30, 256); p.box(bx, cy - 48, 104, 34, 10, INK); p.text(`${s.days(Math.round(at * (s.curve.length - 1)))}  ·  ${num(line[i] * s.kpi[0] / 420)}`, bx + 52, cy - 26, 13, '#fff', 600, 'center');
        p.text(L('Meilleurs magasins', 'Top stores'), 20, 648, 17, INK, 640);
        ['Tunis', 'Sousse', 'Sfax'].forEach((n, r) => { st[r] = near(st[r], s.stores[r], 6, dt); const y = 666 + r * 34; p.text(n, 20, y + 14, 14, INK, 520); p.box(84, y + 4, 228, 12, 6, '#e9eefb'); p.box(84, y + 4, 2.28 * st[r], 12, 6, [BLUE, '#9b7aff', '#00c8ff'][r]); p.text(`${Math.round(st[r])}%`, 370, y + 15, 13.500, GREY, 600, 'right'); });
        p.box(0, 772, W, 72, 0, '#fff'); p.box(0, 772, W, 1, 0, '#e1e7f0'); (['chart', 'store', 'tag', 'user'] as const).forEach((n, r) => { if (!r) p.box(26, 784, 52, 34, 17, '#e6efff'); p.icon(n, 52 + r * 95, 801, 23, r ? GREY : '#2563eb', r ? 1.7 : 2.2); });
      },
    };
  })();

  // ── Bosphore Dispatching: scan a carton, watch the round shorten ──────────
  const dispatch = ((): Screen => {
    const RED = '#e30613', INK = '#1a1a1a', GREY = '#666', GREEN = '#2e7d32';
    const store = (n: number) => L(`Magasin ${n}`, `Store ${n}`);
    let serial = 418, scan = -1, left = 24;
    const card = () => ({ code: `CT-${20000 + serial}`, to: 2 + (serial % 6), n: 1 + (serial % 5), units: 12 + ((serial * 7) % 40), done: 0, y: 0, seed: serial++ });
    let list = [card(), card(), card(), card()]; list.forEach((c, i) => { c.y = i; });
    let units = 612;
    return {
      w: W, h: H,
      act() { if (scan < 0) scan = 0; },
      tap() { this.act(); },
      draw(g, dt) {
        const p = pen(g);
        g.fillStyle = '#f8f8f8'; g.fillRect(0, 0, W, H); p.box(0, 0, W, 116, 0, '#fff'); p.status(INK);
        p.text(L('Mes colis', 'My cartons'), 20, 98, 28, INK, 660); p.dot(352, 88, 19, '#ffebec'); p.icon('pin', 352, 88, 21, RED, 2);
        const target = list[0];
        ([[L('Cartons', 'Cartons'), left], [L('Arrêts', 'Stops'), 6], [L('Transferts', 'Transfers'), 9], [L('Unités', 'Units'), Math.round(units)]] as const).forEach(([t, v], i) => { const x = 20 + i * 89; p.box(x, 132, 83, 74, 16, i ? '#fff' : '#000'); p.text(String(v), x + 13, 168, 26, i ? INK : '#fff', 680); p.text(t, x + 13, 190, 12, i ? GREY : '#d0d0d0', 520); });
        p.box(20, 222, 350, 40, 20, '#fff'); p.edge(20, 222, 350, 40, 20, '#e5e7eb'); p.icon('search', 44, 242, 18, GREY); p.text(L('Carton, transfert, magasin…', 'Carton, transfer, store…'), 64, 247, 14, GREY, 450);
        // the camera opens at the top of the list
        if (scan >= 0) {
          scan += dt / 2.300;
          if (scan > .5 && !target.done) { target.done = .01; left = left > 1 ? left - 1 : 24; }
          if (scan > 1) { scan = -1; units -= target.units; if (units < 100) units = 612; list = [...list.slice(1), Object.assign(card(), { y: 4 })]; }
        }
        const cam = scan < 0 ? 0 : ease(Math.min(scan * 7, (1 - scan) * 7)), top = 278 + cam * 196;
        list.forEach((c, i) => {
          c.y = near(c.y, i, 8, dt); if (c.done) c.done = Math.min(1, c.done + dt * 3);
          const y = top + c.y * 142, d = ease(c.done);
          p.box(20, y, 350, 130, 18, '#fff'); p.edge(20, y, 350, 130, 18, d ? GREEN : '#e5e7eb', 1 + d * 2);
          p.box(34, y + 16, 40, 40, 12, d ? '#e4f3e5' : '#ffebec'); p.icon(d > .4 ? 'check' : 'box', 54, y + 36, 22, d > .4 ? GREEN : RED, 2.200);
          p.text(c.code, 86, y + 33, 17, INK, 660); p.text(L(`${c.n} articles · ${c.units} unités`, `${c.n} items · ${c.units} units`), 86, y + 53, 13, GREY, 460);
          const tag = d > .4 ? L('Chargé', 'Loaded') : L('À livrer', 'To deliver'); p.box(280, y + 20, 78, 26, 13, d > .4 ? '#e4f3e5' : '#f1f1f1'); p.text(tag, 319, y + 38, 12.500, d > .4 ? GREEN : INK, 620, 'center');
          p.dot(48, y + 90, 5, INK); p.box(56, y + 89, 116, 2, 1, '#d6d6d6'); p.dot(182, y + 90, 5, '#b5b5b5'); p.box(190, y + 89, 116, 2, 1, '#d6d6d6'); p.icon('pin', 322, y + 88, 20, RED, 2.200);
          p.text(L('Dépôt', 'Depot'), 40, y + 116, 12.500, GREY, 500); p.text('Transit', 182, y + 116, 12.500, GREY, 500, 'center'); p.text(store(c.to), 342, y + 116, 12.500, INK, 640, 'right');
        });
        if (cam > .01) {
          g.save(); g.beginPath(); g.roundRect(20, 276, 350, 188 * cam, 20); g.clip(); g.fillStyle = '#15130f'; g.fillRect(20, 276, 350, 190);
          g.save(); g.translate(195, 370); g.rotate(Math.sin(scan * 9) * .03 - .05); p.box(-150, -120, 300, 240, 6, '#b98a55'); p.box(-150, -16, 300, 30, 0, '#caa06d'); p.box(-88, -46, 176, 92, 6, '#fff'); p.bars(-74, -34, 150, 50, '#111', target.seed % 90); p.text(target.code, 0, 36, 14, '#111', 600, 'center'); g.restore();
          const c = target.done ? '#4cd964' : '#fff'; g.strokeStyle = c; g.lineWidth = 4; g.lineCap = 'round'; for (const [x, y, u, v] of [[84, 308, 1, 1], [306, 308, -1, 1], [84, 432, 1, -1], [306, 432, -1, -1]]) { g.beginPath(); g.moveTo(x, y + 22 * v); g.lineTo(x, y); g.lineTo(x + 22 * u, y); g.stroke(); }
          if (!target.done) { const y = 370 + Math.sin(scan * 26) * 44; p.box(92, y, 206, 3, 1, '#ff3b30'); }
          g.restore();
        }
        p.box(20, 770, 350, 56, 28, RED); p.icon('scan', lang === 'fr' ? 110 : 128, 798, 23, '#fff', 2.200); p.text(L('Scanner un carton', 'Scan a carton'), 208, 804, 16.500, '#fff', 620, 'center');
      },
    };
  })();

  // ── Le Bosphore RH: clock in on site ──────────────────────────────────────
  const rh = ((): Screen => {
    const RED = '#b4232c', INK = '#111', GREY = '#666', GREEN = '#2e7d32';
    let on = false, press = -1, fill = 0, worked = 0;
    const week = [8, 7.5, 8, 6.5, 0];
    return {
      w: W, h: H,
      act() { if (press < 0) press = 0; },
      tap() { this.act(); },
      draw(g, dt) {
        const p = pen(g);
        g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, W, H); p.status(INK);
        p.dot(42, 92, 22, '#fbecec'); p.text('AB', 42, 97, 14, RED, 700, 'center'); p.text(L('Bonjour, Amine', 'Hello, Amine'), 76, 90, 20, INK, 640); p.text(L('Jeudi 24 décembre', 'Thursday 24 December'), 76, 110, 13.500, GREY, 460); p.icon('chat', 350, 92, 23, INK);
        if (press >= 0) { press += dt / 1.7; if (press > 1) { press = -1; on = !on; } }
        fill = near(fill, on ? 1 : 0, 6, dt); if (on) worked += dt * 60; else worked = near(worked, 0, 3, dt);
        // site map with the allowed circle
        p.box(20, 136, 350, 330, 28, '#fff'); g.save(); g.beginPath(); g.roundRect(20, 136, 350, 330, 28); g.clip();
        g.fillStyle = '#eef0ee'; g.fillRect(20, 136, 350, 330); g.strokeStyle = '#fff'; g.lineWidth = 15; g.beginPath(); g.moveTo(0, 210); g.lineTo(400, 262); g.moveTo(92, 120); g.lineTo(62, 480); g.moveTo(300, 120); g.lineTo(334, 480); g.moveTo(0, 408); g.lineTo(400, 386); g.stroke();
        [[112, 150, 80, 52], [212, 150, 66, 60], [108, 420, 90, 40], [222, 418, 78, 40]].forEach(([x, y, w, h]) => p.box(x, y, w, h, 6, '#dfe3df'));
        const pulse = press >= 0 ? (press * 3) % 1 : 0; p.dot(195, 301, 128, 'rgba(180,35,44,.07)'); g.setLineDash([7, 7]); g.strokeStyle = 'rgba(180,35,44,.45)'; g.lineWidth = 2; g.beginPath(); g.arc(195, 301, 128, 0, 7); g.stroke(); g.setLineDash([]);
        if (press >= 0) { g.strokeStyle = `rgba(180,35,44,${1 - pulse})`; g.lineWidth = 3; g.beginPath(); g.arc(195, 301, 76 + pulse * 54, 0, 7); g.stroke(); }
        g.restore();
        g.shadowColor = 'rgba(60,10,14,.35)'; g.shadowBlur = 24; g.shadowOffsetY = 10; p.dot(195, 301, 78, RED); g.shadowColor = 'transparent';
        if (fill > .01) { g.save(); g.beginPath(); g.arc(195, 301, 78, 0, 7); g.clip(); p.dot(195, 301, 80 * fill, GREEN); g.restore(); }
        if (press >= 0) { g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(195, 301, 68, -Math.PI / 2, -Math.PI / 2 + press * Math.PI * 2); g.stroke(); }
        p.icon(on && press < 0 ? 'check' : 'clock', 195, 282, 38, '#fff', 2);
        p.text(press >= 0 ? (press < .45 ? L('QR code…', 'QR code…') : L('Position…', 'Location…')) : on ? L('Pointé 9:41', 'In at 9:41') : L('Pointer', 'Clock in'), 195, 330, 17, '#fff', 660, 'center');
        // today
        p.box(20, 482, 350, 76, 20, on ? '#e9f4ea' : '#fff'); p.icon('pin', 48, 520, 24, on ? GREEN : GREY, 2); p.text(on ? L('Sur site, présence enregistrée', 'On site, attendance saved') : L('Vous êtes sur le site', 'You are on site'), 72, 516, 15, INK, 600);
        const m = Math.floor(worked / 60); p.text(on ? L(`Temps de travail ${m} min`, `Time worked ${m} min`) : L('À 38 m de l’entrée', '38 m from the entrance'), 72, 537, 13.500, GREY, 460);
        p.text(L('Cette semaine', 'This week'), 20, 592, 17, INK, 640);
        week.forEach((v, i) => { const x = 20 + i * 71.500, today = i === 3; p.box(x, 606, 64, 84, 18, today ? INK : '#fff'); p.text((lang === 'fr' ? ['L', 'M', 'M', 'J', 'V'] : ['M', 'T', 'W', 'T', 'F'])[i], x + 32, 630, 13, today ? '#fff' : GREY, 560, 'center'); p.text(String(21 + i), x + 32, 652, 18, today ? '#fff' : INK, 640, 'center'); p.box(x + 14, 668, 36, 6, 3, today ? '#444' : '#ededed'); p.box(x + 14, 668, 36 * (today ? fill * .4 : v / 8), 6, 3, today ? '#86d08a' : v ? GREEN : '#ededed'); });
        ([['leaf', L('Solde de congés', 'Leave balance'), L('14,5 jours', '14.5 days')], ['receipt', L('Mes demandes', 'My requests'), L('1 en attente', '1 pending')]] as const).forEach(([k, t, v], i) => { const x = 20 + i * 179; p.box(x, 704, 171, 66, 18, '#fff'); p.icon(k, x + 28, 737, 22, RED); p.text(t, x + 50, 730, 12.500, GREY, 480); p.text(v, x + 50, 751, 16, INK, 640); });
        p.box(0, 784, W, 60, 0, '#fff'); (['home', 'cal', 'clock', 'user'] as const).forEach((k, i) => p.icon(k, 54 + i * 94, 808, 23, i ? GREY : RED, i ? 1.7 : 2.200));
      },
    };
  })();

  // ── Visites Équipe: a trip, day by day, and a score for each supplier ─────
  const visits = ((): Screen => {
    const INK = '#f4f2ee', GREY = '#9a98a0', CARD = '#1c1b20', GOLD = '#ffc555';
    const names = ['Atlas Papier', 'Nord Emballage', 'Vega Print', 'Delta Office', 'Orion Pack', 'Lumen Studio'];
    const rows = names.map((n, i) => ({ n, score: i === 0 ? 4 : 0, shown: i === 0 ? 4 : 0 }));
    let day = 0, slide = 0, team = 0;
    return {
      w: W, h: H,
      act() { const from = day * 3, r = [rows[from], rows[from + 1], rows[from + 2]].find((q) => !q.score); if (r) { r.score = 3 + (r.n.length % 3); team = 1; } else { day = 1 - day; if (rows.slice(day * 3, day * 3 + 3).every((q) => q.score)) rows.slice(day * 3, day * 3 + 3).forEach((q) => { q.score = 0; }); } },
      tap(x, y) {
        if (y > 200 && y < 280) { day = x < 130 ? 0 : 1; return; }
        const i = Math.floor((y - 330) / 126); if (i >= 0 && i < 3) { const r = rows[day * 3 + i]; r.score = x > 44 && x < 200 ? clamp(Math.ceil((x - 44) / 30), 1, 5) : r.score ? 0 : 4; team = 1; }
      },
      draw(g, dt) {
        const p = pen(g); g.fillStyle = '#0f0e12'; g.fillRect(0, 0, W, H);
        const glow = g.createRadialGradient(330, 40, 10, 330, 40, 330); glow.addColorStop(0, 'rgba(150,130,255,.38)'); glow.addColorStop(1, 'rgba(150,130,255,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, 400); p.status(INK);
        p.icon('back', 30, 90, 22, INK); p.text(L('Istanbul · 6 jours', 'Istanbul · 6 days'), 52, 99, 25, INK, 640);
        const seen = rows.filter((r) => r.score).length; p.text(L(`${seen} visites notées sur ${rows.length}`, `${seen} of ${rows.length} visits scored`), 20, 134, 14.500, GREY, 480); p.box(20, 150, 350, 8, 4, '#2a2930'); p.box(20, 150, 350 * (rows.reduce((a, r) => a + Math.min(1, r.shown / 3), 0) / rows.length), 8, 4, '#b9adff');
        slide = near(slide, day, 9, dt);
        for (let i = 0; i < 6; i++) { const x = 20 + i * 60, a = clamp(1 - Math.abs(slide - i)); p.box(x, 184, 50, 78, 16, CARD); if (a > .01) { g.globalAlpha = a; p.box(x, 184, 50, 78, 16, '#bcb5f7'); g.globalAlpha = 1; } p.text(L(`J${i + 1}`, `D${i + 1}`), x + 25, 212, 13, a > .5 ? '#17131b' : GREY, 560, 'center'); p.text(String(12 + i), x + 25, 238, 19, a > .5 ? '#17131b' : INK, 640, 'center'); if (i < 2) p.dot(x + 25, 250, 2.500, a > .5 ? '#17131b' : '#b9adff'); }
        p.text(L('Visites du jour', 'Visits today'), 20, 304, 18, INK, 620); p.text(L('3 fournisseurs', '3 suppliers'), 370, 304, 13.500, GREY, 480, 'right');
        g.save(); g.beginPath(); g.rect(0, 316, W, 390); g.clip();
        rows.forEach((r, k) => { r.shown = near(r.shown, r.score, 9, dt); const x = 20 + ((k / 3 | 0) - slide) * W, y = 324 + (k % 3) * 126; if (x < -W || x > W) return;
          p.box(x, y, 350, 114, 20, CARD); p.box(x + 262, y + 14, 74, 86, 14, ['#3d5a80', '#6b4c7a', '#8a5a3c', '#3f6b57', '#7a4a4a', '#4a5a8a'][k]); g.globalAlpha = .9; p.icon(k % 2 ? 'box' : 'store', x + 299, y + 57, 34, '#fff', 1.4); g.globalAlpha = 1;
          p.text(r.n, x + 18, y + 34, 18, INK, 620); p.text(`${9 + (k % 3) * 2}:30  ·  ${L('Papeterie', 'Stationery')}`, x + 18, y + 57, 13.500, GREY, 470);
          for (let i = 0; i < 5; i++) { const a = clamp(r.shown - i); p.star(x + 34 + i * 30, y + 86, 11, '#3a3941'); if (a > .02) p.star(x + 34 + i * 30, y + 86, 11 * (a < .98 ? .6 + a * .6 : 1), GOLD); }
          if (r.shown > .5) p.text(`${r.shown.toFixed(1)}`, x + 190, y + 92, 16, GOLD, 660); });
        g.restore();
        team = Math.max(0, team - dt * .35); const t = ease(Math.min(1, team * 5));
        p.box(20, 712, 350, 52, 18, CARD); ['#ff8a7a', '#7ac6ff', '#9be08a'].forEach((c, i) => { p.dot(46 + i * 20, 738, 13, CARD); p.dot(46 + i * 20, 738, 11, c); }); p.text(t > .5 ? L('Note partagée à l’équipe', 'Score shared with the team') : L('3 collègues en ligne', '3 teammates online'), 112, 743, 14, t > .5 ? GOLD : INK, 540);
        p.box(0, 780, W, 64, 0, '#141318'); (['cal', 'store', 'chat', 'user'] as const).forEach((k, i) => p.icon(k, 54 + i * 94, 806, 23, i ? GREY : '#b9adff', i ? 1.7 : 2.200));
      },
    };
  })();

  // ── Zebra Inventory Scanner: count a zone, sync when there is a signal ────
  const stock = ((): Screen => {
    const HH = 700, RED = '#e31b23', NAVY = '#1a2c4e', INK = '#0f172a', GREY = '#64748b';
    const goods = [L('Cahier A4 200 p.', 'A4 notebook 200 p.'), L('Stylo bleu', 'Blue pen'), L('Classeur A4', 'A4 binder'), L('Colle 21 g', 'Glue stick 21 g'), L('Règle 30 cm', 'Ruler 30 cm')];
    let list = [{ i: 0, n: 24, hit: 0, y: 0 }, { i: 1, n: 60, hit: 0, y: 1 }, { i: 2, n: 12, hit: 0, y: 2 }], beam = 0, wait = 0, idle = 0, turn = 0, total = 96;
    return {
      w: W, h: HH,
      act() { const i = [1, 3, 0, 4, 2][turn++ % 5], had = list.find((l) => l.i === i); beam = 1; idle = 0; wait++; total++; list = [{ i, n: (had?.n ?? 0) + 1, hit: 1, y: had ? had.y : -1 }, ...list.filter((l) => l.i !== i)].slice(0, 5); },
      tap() { this.act(); },
      draw(g, dt) {
        const p = pen(g); g.fillStyle = '#f8fafc'; g.fillRect(0, 0, W, HH); p.box(0, 0, W, 104, 0, NAVY);
        p.text('9:41', 18, 26, 14, '#fff', 600); p.icon('cloud', 364, 21, 20, wait ? '#ffb238' : '#7fe0a4', 2);
        p.text('Zone A-12', 20, 76, 27, '#fff', 660); idle += dt; if (idle > 1.8 && wait) { wait = 0; }
        const msg = wait ? L(`${wait} à envoyer`, `${wait} to sync`) : L('Synchronisé', 'Synced'); g.font = `620 13px ${FONT}`; const w = g.measureText(msg).width + 24; p.box(370 - w, 54, w, 28, 14, wait ? '#ffb238' : '#1f7a4a'); p.text(msg, 370 - w / 2, 73, 13, wait ? '#2a1a00' : '#fff', 620, 'center');
        p.box(20, 120, 350, 48, 14, '#e8ecf2'); p.box(24, 124, 171, 40, 11, '#fff'); p.text(L('Produit', 'Product'), 110, 150, 15.500, INK, 640, 'center'); p.text('Carton', 282, 150, 15.500, GREY, 540, 'center');
        beam = Math.max(0, beam - dt * 1.7); p.box(20, 182, 350, 92, 18, beam ? '#fce8e9' : '#fff'); p.edge(20, 182, 350, 92, 18, beam ? RED : '#dbe2ec', beam ? 2.500 : 1.500);
        p.bars(38, 200, 112, 56, beam ? RED : '#94a3b8', 31); if (beam > .3) p.box(30, 226, 128, 4, 2, RED); p.text(beam ? L('Scan capturé', 'Scan captured') : L('Prêt à scanner', 'Ready to scan'), 174, 224, 18, INK, 640); p.text(beam ? goods[list[0].i] : L('Pressez la gâchette', 'Press the trigger'), 174, 246, 13.500, GREY, 480);
        p.text(L('Articles scannés', 'Scanned items'), 20, 306, 16.500, INK, 640); p.text(`${total} total`, 370, 306, 14.500, GREY, 560, 'right');
        list.forEach((l, i) => { l.y = near(l.y, i, 10, dt); l.hit = Math.max(0, l.hit - dt); const y = 320 + l.y * 62; if (y > 640) return; p.box(20, y, 350, 54, 14, l.hit ? '#fff1d9' : '#fff'); p.edge(20, y, 350, 54, 14, l.hit ? '#ffb238' : '#e2e8f0', 1.500); p.box(30, y + 9, 36, 36, 10, '#eef2f7'); p.icon('box', 48, y + 27, 20, NAVY); p.text(goods[l.i], 78, y + 32, 15.500, INK, 560); p.text(String(l.n), 354, y + 35, 22 + l.hit * 5, l.hit ? '#a35a00' : INK, 680, 'right'); });
        p.box(0, 634, W, 66, 0, '#f8fafc'); p.box(20, 642, 350, 48, 14, RED); p.text(L('VALIDER LA ZONE', 'VALIDATE THE ZONE'), 195, 672, 15.500, '#fff', 680, 'center');
      },
    };
  })();

  // ── POS and finance backend: requests as they come in ─────────────────────
  const pos = ((): Screen => {
    const TW = 900, TH = 590, AMBER = '#ffb238', GREY = '#8d8398', INK = '#f5f0f8';
    const kinds = [['GET', '/products', 200, 'redis'], ['POST', '/sales', 201, 'mysql'], ['GET', '/stock', 200, 'redis'], ['POST', '/payments', 201, 'mysql'], ['GET', '/reports/daily', 200, 'mysql'], ['PUT', '/stock', 200, 'mysql']] as const;
    let rows: { k: number; ms: number; y: number; me: boolean }[] = [], seq = 0, tick = 0, sale = -1, seconds = 0;
    const push = (k: number, me = false) => { rows = [{ k, ms: 6 + ((seq * 37) % 29), y: -1, me }, ...rows].slice(0, 9); seq++; };
    for (let i = 0; i < 8; i++) { push((i * 5 + 2) % 6); }
    rows.forEach((r, i) => { r.y = i; });
    const load = Array.from({ length: 44 }, (_, i) => .4 + .25 * Math.sin(i * .7) + .15 * Math.sin(i * 1.9));
    return {
      w: TW, h: TH,
      act() { sale = 0; push(1, true); },
      tap() { this.act(); },
      draw(g, dt) {
        const p = pen(g); g.fillStyle = '#130a19'; g.fillRect(0, 0, TW, TH); tick += dt; seconds += dt;
        if (tick > .8) { tick = 0; push((seq * 5 + 1) % 6); load.push(clamp(.35 + .3 * Math.sin(seconds * 1.3) + .2 * Math.sin(seconds * 3.1) + .1, .1, 1)); load.shift(); }
        p.text(L('Requêtes en direct', 'Live requests'), 32, 56, 27, INK, 640); p.dot(TW - 108, 47, 6, '#5fd08a'); p.text(L('En ligne', 'Online'), TW - 94, 53, 16, INK, 540);
        g.save(); g.beginPath(); g.rect(0, 80, 540, TH); g.clip();
        rows.forEach((r, i) => { r.y = near(r.y, i, 9, dt); const y = 88 + r.y * 55, [m, path, code, db] = kinds[r.k]; p.box(24, y, 500, 47, 12, r.me ? '#4a2f10' : '#20142a'); if (r.me) p.edge(24, y, 500, 47, 12, AMBER, 2); p.text(m, 42, y + 30, 16, m === 'GET' ? '#7fb2ff' : m === 'POST' ? AMBER : '#c5a7ff', 680); p.text(path, 104, y + 30, 17, INK, 520); p.text(String(code), 300, y + 30, 16, '#7fe0a4', 620); p.text(db, 352, y + 30, 15, GREY, 520); p.text(`${r.ms} ms`, 508, y + 30, 16, GREY, 540, 'right'); });
        g.restore();
        p.box(552, 88, 324, 212, 18, '#20142a'); p.text(L('Requêtes par seconde', 'Requests per second'), 574, 120, 15, GREY, 520); p.text(String(Math.round(180 + load[43] * 90)), 574, 168, 40, INK, 660);
        load.forEach((v, i) => p.box(574 + i * 6.400, 282 - v * 92, 4.200, v * 92, 2, i > 40 ? AMBER : '#5a4668'));
        if (sale >= 0) { sale += dt / 1.9; if (sale > 1.500) sale = -1; }
        p.box(552, 316, 324, 250, 18, '#20142a'); p.text(L('Le trajet d’une vente', 'The path of a sale'), 574, 348, 15, GREY, 520);
        ['Express', 'MySQL', 'Redis', 'Socket.io'].forEach((n, i) => { const y = 384 + i * 46, a = sale < 0 ? 0 : clamp((sale - i * .22) * 6); if (i) { p.box(587, y - 36, 3, 26, 1, '#46344f'); p.box(587, y - 36, 3, 26 * a, 1, AMBER); } p.dot(588, y, 10, '#46344f'); if (a) p.dot(588, y, 10 * a, AMBER); p.text(n, 614, y + 6, 17, INK, 580); p.text([L('reçoit la vente', 'receives the sale'), L('l’enregistre', 'stores it'), L('vide le cache', 'clears the cache'), L('prévient les caisses', 'tells the tills')][i], 856, y + 6, 14.500, a > .5 ? AMBER : GREY, 480, 'right'); });
      },
    };
  })();

  return { librairie_bosphore: shop, bosphore_statistics: stats, bosphore_dispatching: dispatch, bosphore_rh: rh, visites_equipe: visits, inventory_scanner: stock, pos_finance: pos };
}

/** The phone's own home screen, and an app opening out of its icon. */
export function drawHome(g: CanvasRenderingContext2D, icons: (CanvasImageSource | null)[], names: string[], opening: number, app: () => void) {
  const p = pen(g);
  const sky = g.createLinearGradient(0, 0, W, H); sky.addColorStop(0, '#5b2bd6'); sky.addColorStop(.42, '#e0342c'); sky.addColorStop(.75, '#ff9d3c'); sky.addColorStop(1, '#2a1038');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(290, 250, 10, 290, 250, 300); glow.addColorStop(0, 'rgba(255,214,150,.75)'); glow.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  p.status('#fff');
  p.text('9:41', W / 2, 200, 98, '#fff', 560, 'center');
  const at = (i: number) => [32 + (i % 3) * 118, 318 + Math.floor(i / 3) * 128];
  icons.forEach((im, i) => {
    const [x, y] = at(i); g.save(); g.beginPath(); g.roundRect(x, y, 90, 90, 22); g.clip();
    if (im) g.drawImage(im, x, y, 90, 90); else { g.fillStyle = '#ffb238'; g.fillRect(x, y, 90, 90); p.text('API', x + 45, y + 55, 30, '#17131b', 700, 'center'); }
    g.restore(); p.text(names[i], x + 45, y + 108, 13, '#fff', 540, 'center');
  });
  p.box(130, 824, 130, 5, 3, '#fff');
  if (opening > .001) {
    const t = opening, [x, y] = at(0), l = x * (1 - t), u = y * (1 - t), w = 90 + (W - 90) * t, h = 90 + (H - 90) * t;
    g.save(); g.beginPath(); g.roundRect(l, u, w, h, 22 + 30 * t); g.clip(); g.fillStyle = '#d72326'; g.fillRect(l, u, w, h); g.globalAlpha = clamp(t * 3 - .5); g.translate(l, u); g.scale(w / W, w / W); app(); g.restore();
  }
}
