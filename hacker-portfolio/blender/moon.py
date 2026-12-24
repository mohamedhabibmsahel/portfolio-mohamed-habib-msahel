"""Builds the second map: a small colony on a drifting piece of moon.

    python moon.py    -> ../public/world/moon.glb, moon-day.webp, moon-lamps.webp
                         and ../src/world/moon.json

It has the same ten places as the town (city.py), a tower of the same shape in
the middle and a road of the same width, so the game's rules hold on both. See
bake.py for its options. Run pack.mjs afterwards to compress the model.
"""
from bake import bake
from kit import *  # noqa: F403
from kit import C, Matrix, Vector, bmesh, boxes, math, places, random  # noqa: F401

R = 66
lamps = []


# ---------------------------------------------------------------- pieces
def disc(color, x, y, z, r, base=None, to=None, seg=20):
    """A flat round thing facing -Y."""
    cyl(color, x, y, z, r, .05, seg=seg, base=base, rot=(90, 0, 0), to=to)


def porthole(b, x, z, r=.5, lit=None):
    lit = random.random() < .55 if lit is None else lit
    ring("hull2", x, -.06, z, r + .08, .1, base=b)
    disc("lit" if lit else "glass", x, 0, z, r, b, light if lit else None)
    for k in range(6):
        a = k * math.pi / 3
        dome("panel", x + (r + .1) * math.cos(a), -.15, z + (r + .1) * math.sin(a), .035, b, half=False, seg=6)


def airlock(b, x=0, w=1.7, h=2.6, accent="amber"):
    box("panel", x, -.05, 0, w + .7, .3, h + .35, base=b, bevel=.12)
    box("hull2", x, -.16, 0, w, .22, h, base=b, bevel=.05)
    box("panel", x, -.285, 0, .05, .02, h, base=b)
    for s in (-1, 1):
        box("glass", x + s * w * .25, -.28, h * .58, w * .26, .02, h * .2, base=b, bottom=True)
        box("neon", x + s * (w / 2 + .2), -.22, .25, .07, .05, h - .3, base=b, to=light)
    for k in range(6):  # warning stripes over the door
        box(accent if k % 2 else "dark", x + (k - 2.5) * w / 6, -.22, h + .06, w / 6, .05, .18, base=b, bottom=True)
    box("deck", x, -.8, .02, w + .7, 1.4, .13, base=b, bevel=.03)


def ladder(b, x, h):
    for s in (-1, 1):
        rod("panel", (x + s * .22, -.2, 0), (x + s * .22, -.2, h + .5), .035, 5, b)
    for k in range(int(h / .42)):
        rod("panel", (x - .22, -.2, .3 + k * .42), (x + .22, -.2, .3 + k * .42), .025, 4, b)
    slab(b, x, -.12, .6, .25, 0, h)


def dish(x, y, z, r=.9, base=None, up=50, turn=0):
    b = (base or Matrix()) @ mat4((x, y, z), (0, 0, turn))
    cyl("hull2", 0, 0, 0, .1, 1.1, seg=8, base=b)
    t = b @ mat4((0, 0, 1.25), (90 - up, 0, 0))
    bm = bmesh.new()
    n, m = 18, 4
    rows = [[bm.verts.new((r * j / m * math.cos(a), r * j / m * math.sin(a), .42 * r * (j / m) ** 2)) for a in (2 * math.pi * i / n for i in range(n))] for j in range(1, m + 1)]
    mid = bm.verts.new((0, 0, 0))
    for i in range(n):
        bm.faces.new((mid, rows[0][i], rows[0][(i + 1) % n]))
        for p, q in zip(rows, rows[1:]):
            bm.faces.new((p[i], q[i], q[(i + 1) % n], p[(i + 1) % n]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.05)
    bm.transform(t)
    put(bm, "hull", detail)
    for k in range(3):
        a = k * 2.09
        rod("panel", (r * .8 * math.cos(a), r * .8 * math.sin(a), .27 * r), (0, 0, r * .85), .02, 4, t)
    dome("magenta", 0, 0, r * .85, .09, t, half=False, seg=8, to=light)
    pillar(0, 0, r * .7, z, z + 1.3 + r * .8, b)


def solar(x, y, z, base=None, n=2, turn=0):
    b = (base or Matrix()) @ mat4((x, y, z), (0, 0, turn))
    w = n * 1.25
    cyl("panel", 0, 0, 0, .07, 1.0, seg=6, base=b)
    t = b @ mat4((0, 0, 1.15), (32, 0, 0))
    box("hull2", 0, 0, -.05, w + .1, 1.7, .07, base=t, bottom=True, to=detail)
    for i in range(n * 2):
        for j in range(3):
            box("solar", -w / 2 + (i + .5) * w / n / 2, -.55 + j * .55, .025, w / n / 2 - .06, .5, .02, base=t)
    wide(b, 0, 0, w, 1.4, z, z + 1.7)


def projector(b, x, y, z, r=1.3):
    """Where a hologram stands. The hologram itself is only light: he can walk through it."""
    cyl("panel", x, y, z, r, .14, r * .92, 24, b)
    ring("neon", x, y, z + .15, r * .8, .04, b, (0, 0, 0), light)
    pillar(x, y, r, z, z + .16, b)
    for k in range(4):
        a = k * math.pi / 2 + .4
        rod("neon", (x + r * .8 * math.cos(a), y + r * .8 * math.sin(a), z + .15), (x + r * 1.05 * math.cos(a), y + r * 1.05 * math.sin(a), z + 1.0), .012, 3, b, light)


def crystal(x, y, size=1.0, color="neon", z=0.0):
    top = 0
    for k in range(random.randint(4, 6)):
        a, lean = random.uniform(0, 6.28), 0 if k == 0 else random.uniform(14, 38)
        h = size * (2.1 if k == 0 else random.uniform(.7, 1.5))
        r = size * (.34 if k == 0 else random.uniform(.14, .24))
        d = 0 if k == 0 else size * .35
        b = mat4((x + d * math.cos(a), y + d * math.sin(a), z - .1), (0, lean, math.degrees(a)))
        cyl(color, 0, 0, 0, r * .8, h * .72, r, 6, b, to=light if k % 2 == 0 else detail)
        cyl(color, 0, 0, h * .72, r, h * .28, .01, 6, b, to=light if k % 2 == 0 else detail)
        top = max(top, h)
    pillar(x, y, size * .5, z, z + top * .95)


def rock(x, y, r, z=0.0, hit=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2 if r > .7 else 1, radius=r)
    k = Vector([random.uniform(-9, 9) for _ in range(3)])
    for v in bm.verts:
        n = v.co.normalized()
        v.co *= 1 + .22 * math.sin(n.x * 4 + k.x) * math.sin(n.y * 5 + k.y) + .1 * math.sin(n.z * 9 + k.z)
        v.co.z *= .72
    bm.transform(mat4((x, y, z + r * .25), (0, 0, random.uniform(0, 360))))
    put(bm, random.choice(("crag", "moon2", "crag")), detail)
    if hit and r > .4:
        pillar(x, y, r * .92, z, z + r * .9)


def lamp(x, y, h=3.6, color="neon"):
    cyl("panel", x, y, 0, .24, .3, .16, 8)
    cyl("panel", x, y, .3, .07, h - .5, .05, 8)
    cyl("hull", x, y, h + .16, .42, .09, .3, 14)
    ring(color, x, y, h + .08, .26, .07, rot=(0, 0, 0), to=light)
    lamps.append(three(x, y, h))
    block([(x - .12, y - .12, 0), (x + .12, y + .12, h + .25)])


# ---------------------------------------------------------------- the ten places
def module(id, x, y, w, d, h, wall, accent, sign, icon=False):
    """A pressurised block, square to the grid like the houses in town."""
    side = (0 if y > 0 else 180) if abs(y) >= abs(x) else (-90 if x > 0 else 90)
    lw, ld = (w, d) if side in (0, 180) else (d, w)
    b = mat4((x, y, 0), (0, 0, side))
    box(wall, 0, 0, 0, lw, ld, h, base=b, bevel=.4, hit=True)
    box("panel", 0, 0, 0, lw + .3, ld + .3, .6, base=b, bevel=.08)
    box("deck", 0, 0, h, lw - 1.0, ld - 1.0, .06, base=b)
    for sx, sy, a, c in ((0, 1, lw - .5, .3), (0, -1, lw - .5, .3), (1, 0, .3, ld - 1.1), (-1, 0, .3, ld - 1.1)):
        px, py = sx * (lw / 2 - .4), sy * (ld / 2 - .4)
        box(accent, px, py, h - .02, a, c, .5, base=b, bevel=.06)
        slab(b, px, py, a, c, h, h + .5)
    for i, (f, fw) in enumerate(faces(lw, ld)):
        g = b @ f
        floors = max(1, int((h - 1.2) // 3))
        for k in range(int(fw // 3) + 1):  # ribs
            rx = -fw / 2 + .55 + k * (fw - 1.1) / int(fw // 3)
            box("hull2", rx, -.04, .6, .26, .24, h - 1.2, base=g, bevel=.05)
        for fl in range(floors):
            z = 1.9 + fl * 3
            for k in range(int(fw // 3)):
                px = -fw / 2 + .55 + (k + .5) * (fw - 1.1) / int(fw // 3)
                if i == 0 and fl == 0 and abs(px) < 2.2:
                    continue
                if random.random() < .18:  # an instrument panel instead of a window
                    box("panel", px, -.05, z - .55, 1.5, .16, 1.1, base=g, bevel=.05, bottom=True)
                    for u in range(3):
                        box(random.choice(("neon", "amber", "magenta")), px - .4 + u * .4, -.14, z + random.uniform(-.3, .2), .22, .03, .09, base=g, to=light)
                else:
                    porthole(g, px, z, .52)
            if fl:
                box(accent, 0, -.02, fl * 3 + .28, fw - .7, .14, .2, base=g)
        rod("amber", (-fw / 2 + .2, -.16, .6), (-fw / 2 + .2, -.16, h - .5), .07, 6, g)
        rod("hull2", (-fw / 2 + .02, -.1, .6), (-fw / 2 + .02, -.1, h - .5), .05, 6, g)
        box("neon", 0, -.13, h - .34, fw - 1.2, .05, .07, base=g, to=light)
    front = b @ faces(lw, ld)[0][0]
    airlock(front, accent=accent)
    block([front @ Vector((s * 1.6, yy, z)) for s in (-1, 1) for yy, z in ((0, 2.95), (-1.3, 3.2))])
    box(accent, 0, -.65, 2.98, 3.2, 1.3, .16, base=front, bevel=.05, bottom=True)
    ladder(b @ faces(lw, ld)[1][0], ld / 2 - 1.5, h)
    # what stands on a roof
    solar(lw / 2 - 1.75, -ld / 2 + 2.3, h + .06, b, 1, 20)
    dish(-lw / 2 + 1.3, -.6, h + .06, .75, b, 48, 35)
    for k in range(2):
        cyl("hull2", lw / 2 - 1.1, .3 + k * 1.0, h + .06, .36, .8, seg=14, base=b)
        dome("amber", lw / 2 - 1.1, .3 + k * 1.0, h + .86, .36, b, .5, 14)
        pillar(lw / 2 - 1.1, .3 + k * 1.0, .4, h, h + 1.05, b)
    signboard(b, lw, ld, h, sign)
    places.append(landing(id, b, x, y, w, d, lw, ld, h, side, icon))
    return b, lw, ld


# ---------------------------------------------------------------- the ground
bm = bmesh.new()  # the rock it all stands on, hanging in space
n, prof = 72, ((R + 1.4, 0), (R + 2.6, -2.5), (R + .5, -7), (R - 9, -14), (R - 26, -24), (R - 45, -34), (3, -44))
rows = []
for j, (r, z) in enumerate(prof):
    row = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 0 if j == 0 else (1.6 + j * .9) * (math.sin(a * 5 + j * 1.7) * .5 + math.sin(a * 11 + j * 2.9) * .35 + random.uniform(-.3, .3))
        row.append(bm.verts.new(((r + k) * math.cos(a), (r + k) * math.sin(a), z + (k * .5 if j else -.1))))
    rows.append(row)
for p, q in zip(rows, rows[1:]):
    for i in range(n):
        bm.faces.new((q[i], q[(i + 1) % n], p[(i + 1) % n], p[i]))
bm.faces.new(rows[-1][::-1])
put(bm, "crag", solid)
annulus("moon", 62, R + 1.5, -.1, seg=72)
annulus("moon", 25.4, 55.2, 0)
annulus("deck", 0, 26, .06)
annulus("hull", 25.5, 26.1, .03, .08)
annulus("panel", 55.2, 62.2, .02)
for r in (55.0, 62.2):
    annulus("hull2", r, r + .35, -.1, .24)
for i in range(72):
    a = math.radians(i * 5)
    box("neon", 59.7 * math.cos(a), 59.7 * math.sin(a), .025, .12, 1.7, .02, i * 5, to=light)
WAYS = [(-112, 55), (-68, 55), (-150, 55), (-30, 55), (167, 55), (13, 55), (132, 55), (48, 55), (90, 43)]
for a, end in WAYS:
    t, m = math.radians(a), (25.8 + end) / 2
    box("deck", m * math.cos(t), m * math.sin(t), -.1, end - 25.8, 3.2, .135, a, to=solid)
    for s in (-1, 1):
        for k in range(int((end - 27) / 2.6)):  # guide lights
            q = 27 + k * 2.6
            box("amber", q * math.cos(t) - s * 1.72 * math.sin(t), q * math.sin(t) + s * 1.72 * math.cos(t), 0, .3, .1, .1, a, to=light)
for r, h, c in ((12.6, .1, "hull2"), (11.6, .14, "deck")):  # the round step under the tower
    cyl(c, 0, 0, 0, r, h, seg=64, to=solid)
    pillar(0, 0, r, 0, h + .01)
for i in range(24):  # a landing circle
    a = i * 15
    x, y = 9 * math.cos(math.radians(a)), 9 * math.sin(math.radians(a))
    box("amber" if i % 2 else "hull", x, y, .13, .55, 1.5, .03, rz=a)
    if i % 2:
        x, y = 23.4 * math.cos(math.radians(a)), 23.4 * math.sin(math.radians(a))
        box("neon", x, y, .06, 1.6, .12, .04, rz=a, to=light)

# ---------------------------------------------------------------- the places
b, w, d = module("home", 0, -36, 14, 12, 5, "hull", "amber", None)
for s in (-1, 1):
    cyl("hull2", s * 5.2, -4.0, 5, .6, .3, seg=14, base=b)
    pillar(s * 5.2, -4.0, .6, 5, 5.3, b)
    p = b @ Vector((s * 5.2, -4.0, 5.3))
    crystal(p.x, p.y, .6, "magenta" if s > 0 else "neon", p.z)

b, w, d = module("librairie-le-bosphore", 23, -28, 12, 11, 8, "hull", "coral", "LIBRAIRIE", True)
projector(b, -1.4, 1.9, 8.06, 1.5)
for s in (-1, 1):  # an open book
    for k in range(3):
        box("neon", -1.4 + s * .85, 1.9, 9.5 + k * .1, 1.6, 2.0, .03, base=b, rot=(0, s * -(14 + k * 7), 0), to=light, bottom=True)
box("magenta", -1.4, 1.9, 9.35, .12, 2.0, .12, base=b, to=light, bottom=True)

b, w, d = module("bosphore-statistics", 38, -5, 11, 11, 13, "hull2", "teal", "STATISTICS", True)
projector(b, -1.3, 2.2, 13.06, 1.7)
for i, (hh, c) in enumerate(((.8, "neon"), (1.4, "violet"), (2.1, "magenta"), (2.9, "amber"))):
    box(c, -2.35 + i * .7, 2.2, 13.7, .46, .46, hh, base=b, to=light, bottom=True)

b, w, d = module("bosphore-dispatching", 33, 19, 14, 12, 7, "hull", "yellow", "DISPATCHING", True)
projector(b, -1.6, 1.9, 7.06, 1.9)
box("amber", -2.1, 1.9, 8.1, 1.9, 1.1, 1.15, base=b, to=light, bottom=True, bevel=.06)
box("neon", -.6, 1.9, 8.1, .85, 1.05, .8, base=b, to=light, bottom=True, bevel=.1)
for x in (-2.7, -.7):
    for s in (-1, 1):
        ring("magenta", x, 1.9 + s * .6, 8.05, .24, .06, b, to=light)

b, w, d = module("le-bosphore-rh", 12, 35, 12, 11, 16, "hull2", "plum", "BOSPHORE RH", True)
projector(b, -1.4, 2.2, 16.06, 1.5)
ring("neon", -1.4, 2.2, 18.2, 1.2, .07, b, to=light)
for k in range(12):
    a = k * math.pi / 6
    dome("neon", -1.4 + .98 * math.cos(a), 2.2, 18.2 + .98 * math.sin(a), .05, b, half=False, seg=6, to=light)
rod("magenta", (-1.4, 2.2, 18.2), (-1.4, 2.2, 19.0), .05, 5, b, light)
rod("magenta", (-1.4, 2.2, 18.2), (-.85, 2.2, 18.0), .05, 5, b, light)

b, w, d = module("visites-equipe", -13, 34, 12, 11, 11, "hull", "blue", "VISITES", True)
projector(b, -1.4, 2.2, 11.06, 1.4)
ring("magenta", -1.4, 2.2, 13.4, .62, .16, b, to=light)
cyl("magenta", -1.4, 2.2, 11.7, .02, 1.25, .52, 14, b, to=light)
for k in range(2):
    ring("neon", -1.4, 2.2, 11.45, .5 + k * .45, .03, b, (0, 0, 0), light)

b, w, d = module("zebra-inventory-scanner", -34, 18, 14, 12, 7, "hull2", "navy", "INVENTORY", True)
projector(b, -2.0, 2.0, 7.06, 1.9)
xs = -3.6
for i in range(13):
    bw = random.choice((.1, .17, .26))
    if i % 2 == 0:
        box("neon", xs + bw / 2, 2.0, 7.9, bw, .05, 1.9, base=b, to=light, bottom=True)
    xs += bw + .07
box("glow", -2.0, 1.9, 8.8, 3.5, .04, .06, base=b, to=light, bottom=True)

b, w, d = module("pos-finance-backend", -38, -7, 11, 11, 12, "hull", "green", "POS + FINANCE", False)
projector(b, -.2, 2.2, 12.06, 1.8)
for i in range(3):
    for k in range((2, 5, 3)[i]):
        cyl(("amber", "lit")[k % 2], -1.25 + i * 1.05, 2.2, 12.6 + k * .24, .42, .12, base=b, seg=18, to=light)

b, w, d = module("about", -22, -28, 12, 11, 9, "hull2", "yellow", "ABOUT ME")
projector(b, .2, 2.2, 9.06, 1.7)
box("neon", .2, 2.2, 11.0, 2.1, 2.1, .1, 45, base=b, to=light, bottom=True)  # graduation cap
cyl("violet", .2, 2.2, 10.35, .75, .6, base=b, seg=18, to=light)
rod("amber", (1.5, 2.2, 11.05), (1.5, 2.2, 10.2), .04, 4, b, light)

# the tower in the middle: contact. Same sizes as the lighthouse, see engine.ts.
H = 20
cyl("panel", 0, 0, 0, 4.4, 1.0, seg=32)
for k in range(5):
    r0, r1 = 3.4 - k * .26, 3.4 - (k + 1) * .26
    cyl("hull" if k % 2 == 0 else "hull2", 0, 0, 1 + k * 3.6, r0, 3.6, r1, 32)
    ring("neon" if k % 2 else "amber", 0, 0, 1.1 + k * 3.6, r0 + .02, .07, rot=(0, 0, 0), to=light)
    for q in range(6):
        a = q * math.pi / 3 + k * .5
        t = r0 - .13
        porthole(mat4((t * math.cos(a), t * math.sin(a), 0), (0, 0, math.degrees(a) + 90)), 0, 3 + k * 3.6, .36, True)
cyl("hull2", 0, 0, 19, 2.2, 1.0, 5.4, 32)
cyl("deck", 0, 0, H, 5.4, 0.06, seg=32)
for k in range(24):
    a = k * math.pi / 12
    cyl("hull", 5.15 * math.cos(a), 5.15 * math.sin(a), H, 0.05, 0.9, seg=6)
ring("neon", 0, 0, H + .9, 5.15, 0.06, rot=(0, 0, 0), to=light)
cyl("hull", 0, 0, H, 1.5, 0.9, seg=20)
cyl("neon", 0, 0, H + .9, 1.15, 1.9, seg=16, to=light)
for k in range(8):
    a = k * math.pi / 4
    cyl("panel", 1.25 * math.cos(a), 1.25 * math.sin(a), H + .9, 0.06, 1.9, seg=6)
cyl("amber", 0, 0, H + 2.8, 1.8, 0.25, seg=20)
dome("hull", 0, 0, H + 3.05, 1.5, squash=.6)
cyl("panel", 0, 0, H + 3.8, 0.08, 2.3, seg=6)
ring("glow", 0, 0, H + 6.6, 0.62, 0.11, to=light)
block([(-2.6, -2.6, 0), (2.6, 2.6, 19)])
pillar(0, 0, 4.4, 0, 1.0)
pillar(0, 0, 3.35, 1.0, 19)
pillar(0, 0, 5.35, 19, H + .06)
for k in range(48):
    pillar(5.15 * math.cos(k * math.pi / 24), 5.15 * math.sin(k * math.pi / 24), .2, H, H + .95)
block([(-1.3, -1.3, H), (1.3, 1.3, H + 4)])
places.append(dict(id="contact", land=three(0, -3.2, H), ring=three(0, 0, H + 6.6), center=three(0, 0, H), half=[5, 5], turn=0))


# ---------------------------------------------------------------- the colony between them
def garden(x, y, r):
    """A greenhouse: a frame of triangles over things that grow."""
    cyl("hull2", x, y, 0, r + .15, .5, seg=24)
    cyl("green", x, y, .5, r - .2, .03, seg=24)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for e in bm.edges:
        p, q = (v.co for v in e.verts)
        if p.z > -.05 and q.z > -.05:
            rod("hull", (x + p.x, y + p.y, .5 + p.z), (x + q.x, y + q.y, .5 + q.z), .045, 4)
    bm.free()
    for k in range(int(r * 6)):
        a, q = random.uniform(0, 6.28), (r - .9) * math.sqrt(random.random())
        px, py = x + q * math.cos(a), y + q * math.sin(a)
        blobs(random.choice(("leaf", "green", "cactus")), px, py, .7, random.uniform(.3, .55), 3, sway=lambda p: .04)
        if k % 2:
            blobs(random.choice(("red", "orange", "pink", "yellow")), px + .2, py, 1.1, .14, 3)
    cyl("trunk", x, y, .5, .14, r * .5, .09, 7)
    leaves("leaf", [(x + math.cos(k) * .7, y + math.sin(k) * .7, .5 + r * .5 + (k % 3) * .3) for k in range(9)], 12, .42, .5, .06)
    dome("lit", x, y, .5 + r * .86, .16, half=False, seg=8, to=light)
    pillar(x, y, r + .1, 0, .5)
    for t in (12, 30, 48, 66, 80):
        t = math.radians(t)
        pillar(x, y, r * math.cos(t), .5, .5 + r * math.sin(t))


def pod(x, y, length, r, turn=0):
    """A round house lying on its side, along x or y."""
    b = mat4((x, y, 0), (0, 0, turn))
    n = 5
    for k in range(n):
        cyl("hull" if k % 2 == 0 else "hull2", -length / 2 + k * length / n, 0, r, r, length / n - .06, seg=20, base=b, rot=(0, 90, 0))
        if k:
            ring("amber", -length / 2 + k * length / n - .03, 0, r, r + .02, .09, b, (0, 90, 0))
    for s in (-1, 1):
        box("panel", 0, s * r * .75, 0, length * .9, .5, .7, base=b, bevel=.08)
        porthole(b @ mat4((s * (length / 2 + .02), 0, 0), (0, 0, 90 * s)), 0, r, r * .5, True)
    for k in range(3):
        t = b @ mat4((-length / 2 + (k + 1) * length / 4, 0, r), (0, 0, 0)) @ mat4((0, 0, 0), (-38, 0, 0))
        disc("lit", 0, -r - .01, 0, .34, t, light, 14)
        ring("panel", 0, -r - .03, 0, .4, .07, t)
    for t in (0, 25, 45, 62, 78):
        t = math.radians(t)
        slab(b, 0, 0, length, 2 * r * math.cos(t), 0, r + r * math.sin(t))


def tanks(x, y):
    for k, (px, py, r, h, c) in enumerate(((0, 0, 1.3, 3.8, "hull"), (2.7, .3, 1.0, 2.9, "hull2"), (1.2, 2.1, .8, 2.3, "amber"))):
        cyl(c, x + px, y + py, .3, r, h, seg=20)
        dome(c, x + px, y + py, .3 + h, r, squash=.55, seg=20)
        ring("panel", x + px, y + py, .3 + h * .3, r + .02, .06, rot=(0, 0, 0))
        ring("panel", x + px, y + py, .3 + h * .85, r + .02, .06, rot=(0, 0, 0))
        cyl("panel", x + px, y + py, 0, r * .8, .35, seg=12)
        pillar(x + px, y + py, r, 0, .3 + h + r * .3)
    rod("amber", (x, y, 1.2), (x + 2.7, y + .3, 1.2), .12, 8)
    rod("neon", (x + 2.7, y + .3, .8), (x + 1.2, y + 2.1, .8), .05, 6, to=light)


def rocket(x, y, h=13.0, accent="coral"):
    r = 1.25
    cyl("panel", x, y, 0, 3.2, .35, 2.9, 24)
    pillar(x, y, 3.0, 0, .35)
    for k in range(12):
        a = k * math.pi / 6
        box("amber" if k % 2 else "dark", x + 2.75 * math.cos(a), y + 2.75 * math.sin(a), .36, .4, 1.1, .02, math.degrees(a))
    prof = [(.75, 1.3), (1.05, 1.9), (r, 3.4), (r, h * .62), (r * .86, h * .76), (r * .5, h * .9), (.04, h)]
    for k, (p, q) in enumerate(zip(prof, prof[1:])):
        cyl("hull" if k < 3 else accent, x, y, p[1], p[0], q[1] - p[1], q[0], 24)
    cyl("dark", x, y, .75, .85, .6, .55, 16)
    for k in range(4):
        a = k * 90 + 45
        b = mat4((x, y, 0), (0, 0, a))
        box(accent, 1.75, 0, 1.0, 1.3, .16, 2.3, base=b, rot=(0, 14, 0), bevel=.05, bottom=True)
        rod("panel", (2.25, 0, .35), (1.7, 0, 1.9), .09, 6, b)
    f = mat4((x, y, 0), (0, 0, math.degrees(math.atan2(-y, -x)) + 90))
    porthole(f @ mat4((0, -r + .02, 0)), 0, h * .5, .42, True)
    porthole(f @ mat4((0, -r + .02, 0)), 0, h * .37, .3, True)
    ring("neon", x, y, 3.5, r + .02, .05, rot=(0, 0, 0), to=light)
    pillar(x, y, 1.7, .3, 3.0)
    pillar(x, y, r, 1.3, h * .7)
    pillar(x, y, r * .8, h * .7, h * .85)
    pillar(x, y, .4, h * .85, h)


for x, y, r in ((-19.5, 9.5, 3.0), (19.5, -10.5, 2.8), (47.5, 7.5, 3.4), (-47, -23, 3.3)):
    garden(x, y, r)
for x, y, l, r, t in ((-11, -48.5, 6.5, 1.9, 0), (11, -48.5, 6.5, 1.9, 0), (49, -19, 6.5, 2.0, 90), (-49.5, 4, 7, 2.0, 90), (0, 47, 7.5, 2.2, 0), (27, 43, 7, 2.0, 0), (-20, -9.5, 5, 1.7, 90), (0, 21.5, 6, 1.9, 0)):
    pod(x, y, l, r, t)
tanks(35, -36)
tanks(-29, 41)
rocket(-36.5, -36.5, 14.5, "coral")
rocket(42.5, 32, 12, "blue")
for x, y in ((-44, 33), (-47.6, 29.4), (-40.6, 36.8)):
    solar(x, y, 0, None, 3, 25)
dish(19.5, 9.5, 0, 2.3, None, 42, 120)
dish(-26.5, -15.5, 0, 1.6, None, 50, -60)

for i in range(12):
    a = math.radians(15 + i * 30)
    lamp(20 * math.cos(a), 20 * math.sin(a), 4.2, "neon" if i % 2 else "amber")
for i in range(24):
    a = math.radians(7.5 + i * 15)
    if abs(i * 15 + 7.5 - 180) > 8:
        lamp(63.4 * math.cos(a), 63.4 * math.sin(a), 3.4)
for i in range(56):  # beacons along the edge
    a = 2 * math.pi * i / 56
    x, y = 65.4 * math.cos(a), 65.4 * math.sin(a)
    if x < 0 and abs(y) < 4.5:
        continue
    cyl("hull", x, y, -.1, .24, .8, .16, 8)
    dome("glow" if i % 2 else "amber", x, y, .7, .15, half=False, seg=8, to=light)
    block([(x - .22, y - .22, 0), (x + .22, y + .22, .9)])

# seats in the square, and crystals growing where nobody walks
for a in (0, 60, 120, 180, 240, 300):
    t = math.radians(a)
    b = mat4((14.6 * math.cos(t), 14.6 * math.sin(t), .06), (0, 0, a - 90))
    box("hull", 0, 0, .3, 2.3, .7, .18, base=b, bevel=.06, bottom=True)
    box("neon", 0, -.36, .34, 2.0, .03, .05, base=b, to=light, bottom=True)
    for s in (-1, 1):
        box("panel", s * .8, 0, 0, .3, .5, .32, base=b)
    wide(b, 0, 0, 2.3, .7, 0, .55)
for a in (30, 90, 150, 210, 330):
    t = math.radians(a)
    cyl("hull2", 15 * math.cos(t), 15 * math.sin(t), .06, 1.0, .55, 1.15, 14)
    pillar(15 * math.cos(t), 15 * math.sin(t), 1.1, 0, .62)
    crystal(15 * math.cos(t), 15 * math.sin(t), .95, random.choice(("neon", "violet", "magenta")), .6)

# the dock, where a pier would be
for k in range(20):
    box("deck" if k % 2 else "panel", -65.9 - k * 1.65, 0, .02, 1.58, 4.6, .2, bottom=True, to=solid)
for k in range(6):
    box("deck" if k % 2 else "panel", -99.1 - k * 1.7, 0, .02, 1.63, 11, .2, bottom=True, to=solid)
block([(-98.2, -2.3, -.3), (-65, 2.3, .22)])
block([(-108.4, -5.5, -.3), (-98.2, 5.5, .22)])
for k in range(9):
    x = -67 - k * 4.1
    for s in (-1, 1):
        ys = s * (5.3 if x < -98 else 2.15)
        cyl("hull2", x, ys, .1, .12, 1.0, .08, 8)
        dome("neon", x, ys, 1.16, .11, half=False, seg=8, to=light)
        block([(x - .14, ys - .14, 0), (x + .14, ys + .14, 1.25)])
        rod("panel", (x, ys, 0), (x + 1.5, ys * .4, -3), .07, 5)
for p in ((-99, -4.6), (-99, 4.6), (-107.5, -4.6), (-107.5, 4.6)):
    lamp(*p, 5, "amber")
crystal(-106.3, 0, .8, "violet", .2)

# rocks and crystals, scattered but never in the way
def free(x, y, m):
    if any(q[0] - m < x < q[3] + m and q[2] - m < -y < q[5] + m for q in boxes):
        return False
    if any(min(p[0] for p in q) - m < x < max(p[0] for p in q) + m and min(p[1] for p in q) - m < y < max(p[1] for p in q) + m for q in late):
        return False
    r, a = math.hypot(x, y), math.atan2(y, x)
    if not 27 < r < 54.2 - m:
        return False
    for w, end in WAYS:
        da = (a - math.radians(w) + math.pi) % (2 * math.pi) - math.pi
        if abs(da) < 1.2 and abs(r * math.sin(da)) < 1.9 + m and r < end + 1:
            return False
    return True


def scatter(n, margin, fn):
    k = 0
    for _ in range(n * 40):
        r, a = 54 * math.sqrt(random.random()), random.uniform(0, 6.28)
        x, y = r * math.cos(a), r * math.sin(a)
        if free(x, y, margin):
            fn(x, y)
            k += 1
            if k == n:
                return


scatter(7, 2.4, lambda x, y: crystal(x, y, random.uniform(1.9, 2.5), random.choice(("neon", "violet", "magenta"))))
scatter(26, 1.7, lambda x, y: crystal(x, y, random.uniform(.7, 1.35), random.choice(("neon", "violet", "magenta", "violet"))))
scatter(34, 1.5, lambda x, y: rock(x, y, random.uniform(.6, 1.5)))
scatter(170, .4, lambda x, y: rock(x, y, random.uniform(.08, .36)))
for i in range(70):  # broken edge
    a, r = random.uniform(0, 6.28), random.uniform(R + 1.2, R + 3.5)
    x, y = r * math.cos(a), r * math.sin(a)
    if not (x < 0 and abs(y) < 3.5):
        rock(x, y, random.uniform(.6, 1.8), -2.2, False)
for i in range(46):  # pieces that came loose, far enough out to be only scenery
    a, r = random.uniform(0, 6.28), random.uniform(84, 190)
    if abs(math.degrees(a) - 180) > 20:
        rock(r * math.cos(a), r * math.sin(a), random.uniform(1.0, 6.5), random.uniform(-26, 24), False)

tokens = [three(*p) for p in ((0, -16, 1.1), (-24.6, 2.5, 1.1), (17, -14.6, 1.1), (0, 21.5, 4.9), (-20, -9.5, 4.5), (49, -19, 5.1), (-102.5, 0, 1.4),
                              (0, 38.8, 1.1), (43.6, 14.6, 1.1), (15.5, 38.2, 17.4), (-5.5, -51, 1.1), (3.4, 2.4, H + 1.1))]
loose = []
for k, (x, y) in enumerate(((-12, 14), (-12.7, 14.3), (-12.3, 14.2), (12.4, 13.2), (13.2, 12.8), (-6, -24), (-6.9, -23.8), (-63.4, -5.5), (-63.4, -6.6), (-103, 4.4))):
    loose.append(["Crate", x, 1.6 if k == 2 else .5, -y, random.uniform(-.3, .3)])
for x, y in ((8.2, 22.4), (9.1, 22.8), (8.6, 23.6), (-63.2, 6), (-63.6, 7.1), (30, -38)):
    loose.append(["Barrel", x, .6, -y, 0])
for x, y in ((5.4, -22.5), (-24.6, -17.4), (30.5, 8)):
    loose.append(["Ball", x, .5, -y, 0])
for k in range(7):
    t = math.radians(-96 + k * 1.7)
    loose.append(["Cone", 64.2 * math.cos(t), .55, -64.2 * math.sin(t), 0])
loose = [[a if isinstance(a, str) else round(a, 2) for a in p] for p in loose]
cats = [[*three(8.6, -30.6, 0), 2.4], [*three(-101, 1.6, .22), 1.6]]

bake("moon", ("moon-day", "moon-lamps"), "moon", sky_color=(.30, .33, .72, 1), sky_power=.42, sun_color=(1.0, .93, .84), sun_power=4.6,
     radius=R, tokens=tokens, loose=loose, cats=cats, lamps=lamps, grass=[])
