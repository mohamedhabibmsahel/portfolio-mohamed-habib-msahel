"""Builds the fourth map: a city under the sea, after the old harbour of Carthage.

    python reef.py    -> ../public/world/reef.glb, reef-day.webp, reef-lamps.webp
                         and ../src/world/reef.json

The ten places, the tower and the ring road have the sizes of the town's, so
the game's rules hold here too, except that everyone swims. See bake.py for its
options. Run pack.mjs afterwards to compress the model.
"""
from bake import bake
from kit import *  # noqa: F403
from kit import C, Matrix, Vector, bmesh, boxes, math, places, random  # noqa: F401

R = 66
lamps = []
CORALS = ("coral", "pink", "sponge", "violet", "brain", "tentacle", "yellow")


# ---------------------------------------------------------------- old stones
def column(x, y, z, r, h, base=None, broken=False, color="marble"):
    """A fluted column. A broken one ends in a slant, without its capital."""
    b = (base or Matrix()) @ mat4((x, y, z))
    box("marble2", 0, 0, 0, r * 2.7, r * 2.7, r * .5, base=b, bevel=r * .08)
    ring(color, 0, 0, r * .72, r * 1.05, r * .24, b, (0, 0, 0))
    top = h if broken else h - r * 1.1
    bm = bmesh.new()
    n, rows = 20, []
    for j in range(5):
        t = j / 4
        rows.append([bm.verts.new(((r * (1 - .14 * t) * (1 - .09 * (i % 2))) * math.cos(2 * math.pi * i / n), (r * (1 - .14 * t) * (1 - .09 * (i % 2))) * math.sin(2 * math.pi * i / n),
                                   r * .8 + (top - r * .8) * t + (r * .55 * math.cos(2 * math.pi * i / n + 1) + random.uniform(-.1, .1) * r if broken and j == 4 else 0))) for i in range(n)])
    for p, q in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]))
    bm.faces.new(rows[-1])
    bm.transform(b)
    put(bm, color)
    if not broken:
        cyl(color, 0, 0, top, r * .9, r * .55, r * 1.3, 16, b)
        box("marble2", 0, 0, h - r * .55, r * 2.7, r * 2.7, r * .55, base=b, bevel=r * .08)
    pillar(x, y, r * 1.02, z, z + h, base)


def drum(x, y, r, turn):
    """A piece of a fallen column."""
    b = mat4((x, y, r * .88), (0, 0, turn))
    n = random.uniform(1.4, 3.2)
    cyl("marble", -n / 2, 0, 0, r, n, r * .95, 14, b, (0, 90, 0))
    cyl("marble2", n / 2 - .02, 0, 0, r * .3, .05, seg=8, base=b, rot=(0, 90, 0))
    wide(mat4((x, y, 0), (0, 0, turn)), 0, 0, n, r * 1.7, 0, r * 1.75)


def amphora(x, y, z=0.0, s=1.0, base=None, lean=0, color="terra"):
    b = (base or Matrix()) @ mat4((x, y, z), (lean, 0, random.uniform(0, 360)))
    prof = ((.05, 0), (.16, .12), (.34, .5), (.40, .85), (.33, 1.12), (.13, 1.32), (.11, 1.55), (.18, 1.62))
    for p, q in zip(prof, prof[1:]):
        cyl(color, 0, 0, p[1] * s, p[0] * s, (q[1] - p[1]) * s, q[0] * s, 14, b, caps=False)
    for k in (.72, .82):
        ring("marble", 0, 0, k * s, .392 * s, .018 * s, b, (0, 0, 0))
    for t in (-1, 1):
        rod(color, (t * .12 * s, 0, 1.5 * s), (t * .33 * s, 0, 1.42 * s), .04 * s, 6, b)
        rod(color, (t * .33 * s, 0, 1.43 * s), (t * .32 * s, 0, 1.08 * s), .04 * s, 6, b)
    if not lean:
        pillar(x, y, .4 * s, z, z + 1.6 * s, base)


def tanit(b, x, z, s=1.0, color="bronze", to=None):
    """The sign of Tanit: a disc over a bar over a triangle."""
    cyl(color, x, -.05, z, .62 * s, .1, .05, 3, b @ mat4((0, 0, 0)), (90, 0, 0), to=to)
    bm = bmesh.new()
    v = [bm.verts.new((x + p * s, y, z + q * s)) for y in (-.12, 0) for p, q in ((-.55, -.5), (.55, -.5), (0, .4))]
    bm.faces.new(v[:3]), bm.faces.new(v[3:][::-1])
    for i in range(3):
        bm.faces.new((v[i], v[3 + i], v[3 + (i + 1) % 3], v[(i + 1) % 3]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.transform(b)
    put(bm, color, to)
    box(color, x, -.06, z + .42 * s, 1.25 * s, .12, .13 * s, base=b, bottom=True, to=to)
    for t in (-1, 1):
        box(color, x + t * .58 * s, -.06, z + .42 * s, .12 * s, .12, .3 * s, base=b, bottom=True, to=to)
    cyl(color, x, 0, z + .86 * s, .27 * s, .12, seg=18, base=b, rot=(90, 0, 0), to=to)


# ---------------------------------------------------------------- what grows
def staghorn(x, y, z=0.0, s=1.0, color="coral", base=None):
    """Branching coral."""
    b = (base or Matrix()) @ mat4((x, y, z))

    def grow(p, d, l, r, depth):
        q = p + d * l
        cyl_ = Matrix.Translation(p) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        cyl(color, 0, 0, 0, r, l, r * .8, 6, b @ cyl_)
        if not depth:
            dome("paper", q.x, q.y, q.z, r * .95, b, half=False, seg=6)
            return
        for _ in range(random.choice((2, 3))):
            e = (d + Vector((random.uniform(-.8, .8), random.uniform(-.8, .8), random.uniform(.0, .5)))).normalized()
            grow(q, e, l * random.uniform(.68, .86), r * .78, depth - 1)

    for k in range(3):
        a = k * 2.1 + random.random()
        grow(Vector((0, 0, -.1)), Vector((math.cos(a) * .5, math.sin(a) * .5, 1)).normalized(), .5 * s, .13 * s, 3)


def brain(x, y, z=0.0, r=.8, color="brain", base=None):
    """A round coral with furrows."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    k = random.uniform(0, 9)
    for v in bm.verts:
        n = v.co.normalized()
        v.co *= 1 + .05 * math.sin(n.x * 13 + 3 * math.sin(n.y * 5 + k)) + .04 * math.sin(n.z * 14 + 3 * math.sin(n.x * 4 + k))
        v.co.z *= .72
    bm.transform((base or Matrix()) @ mat4((x, y, z + r * .18)))
    put(bm, color, detail)
    pillar(x, y, r * .85, z, z + r * .75, base)


def sponge(x, y, z=0.0, s=1.0, color="sponge", base=None):
    for k in range(random.randint(4, 6)):
        a, d = k * 1.25 + random.random(), 0 if k == 0 else .34 * s
        h, r = s * random.uniform(.8, 1.9), s * random.uniform(.15, .22)
        b = (base or Matrix()) @ mat4((x + d * math.cos(a), y + d * math.sin(a), z - .05), (random.uniform(-10, 10), random.uniform(-10, 10), 0))
        cyl(color, 0, 0, 0, r * .75, h, r, 10, b, caps=False)
        ring(color, 0, 0, h, r, r * .22, b, (0, 0, 0))
        cyl("dark", 0, 0, h - .08, r * .9, .02, seg=10, base=b)
    pillar(x, y, .5 * s, z, z + 1.3 * s, base)


def fan(x, y, z=0.0, s=1.0, color="violet", turn=0, base=None):
    """A sea fan: a flat net of twigs."""
    b = (base or Matrix()) @ mat4((x, y, z), (0, 0, turn))
    sway = lambda p: .10

    def grow(p, a, l, r, depth):
        q = (p[0] + math.sin(a) * l, 0, p[2] + math.cos(a) * l)
        rod(color, p, q, r, 5, b, sway=sway)
        if depth:
            for t in (-1, 0, 1) if depth > 2 else (-1, 1):
                grow(q, a + t * random.uniform(.32, .52), l * random.uniform(.74, .9), r * .74, depth - 1)

    grow((0, 0, -.1), 0, .55 * s, .075 * s, 4)


def anemone(x, y, z=0.0, s=1.0, color="tentacle", base=None):
    b = (base or Matrix()) @ mat4((x, y, z))
    cyl("plum", 0, 0, 0, .42 * s, .4 * s, .5 * s, 14, b)
    for k in range(26):
        a, q = k * 2.4, .46 * s * math.sqrt((k + .5) / 26)
        p = (q * math.cos(a), q * math.sin(a), .38 * s)
        e = (p[0] * 1.9, p[1] * 1.9, (.95 - .5 * q / s) * s)
        rod(color, p, e, .045 * s, 5, b, sway=lambda v: .16)
        dome("lit" if k % 3 else "neon", *e, .065 * s, b, half=False, seg=6, to=light if k % 3 == 0 else detail)
    pillar(x, y, .5 * s, z, z + .8 * s, base)


def kelp(x, y, h, z=0.0):
    """Tall weed, moving more the higher it is."""
    color = random.choice(("leaf", "green", "olive"))
    for k in range(3):
        a = k * 2.1 + random.random()
        px, py = x + .28 * math.cos(a), y + .28 * math.sin(a)
        l = h * random.uniform(.7, 1)
        bm = bmesh.new()
        n = max(4, int(l / .55))
        rows = []
        for j in range(n + 1):
            t = j / n
            w = (.17 * (1 - t) ** .5 + .015) * (1 + .35 * math.sin(j * 2.2))
            c = Vector((px + .18 * math.sin(t * 7 + a), py + .18 * math.cos(t * 6 + a), z + l * t))
            d = Vector((math.cos(a + t * 2.5), math.sin(a + t * 2.5), 0)) * w
            rows.append((bm.verts.new(c - d), bm.verts.new(c + d)))
        for p, q in zip(rows, rows[1:]):
            bm.faces.new((p[0], p[1], q[1], q[0]))
        put(bm, color, detail, lambda p, l=l: min(1, max(0, (p.z - z) / l)) * .8)
        for j in range(2, n, 2):
            t = j / n
            leaves(color, [(px + .18 * math.sin(t * 7 + a), py + .18 * math.cos(t * 6 + a), z + l * t)], 3, .5, .06, t * .8)


def garden(x, y, r, n, z=0.0):
    """A patch of mixed corals."""
    for k in range(n):
        a, q = k * 2.4 + random.random() * .5, r * math.sqrt((k + .3) / n)
        px, py, s = x + q * math.cos(a), y + q * math.sin(a), random.uniform(.6, 1.15)
        c = random.choice(CORALS)
        kind = random.random()
        if kind < .3:
            staghorn(px, py, z, s, c)
        elif kind < .52:
            brain(px, py, z, s * .75, c)
        elif kind < .7:
            sponge(px, py, z, s * .8, c)
        elif kind < .86:
            fan(px, py, z, s * 1.2, c, random.uniform(0, 180))
        else:
            anemone(px, py, z, s)


def rock(x, y, r, z=0.0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2 if r > .7 else 1, radius=r)
    k = Vector([random.uniform(-9, 9) for _ in range(3)])
    for v in bm.verts:
        n = v.co.normalized()
        v.co *= 1 + .22 * math.sin(n.x * 4 + k.x) * math.sin(n.y * 5 + k.y) + .1 * math.sin(n.z * 9 + k.z)
        v.co.z *= .72
    bm.transform(mat4((x, y, z + r * .25), (0, 0, random.uniform(0, 360))))
    put(bm, random.choice(("marble2", "stone", "algae")), detail)
    if r > .4:
        pillar(x, y, r * .92, z, z + r * .9)


def lamp(x, y, h=3.4):
    """A bronze post with a jellyfish for a light."""
    cyl("bronze", x, y, 0, .26, .3, .16, 8)
    cyl("bronze", x, y, .3, .07, h - .5, .05, 8)
    ring("bronze", x, y, h - .15, .2, .035, rot=(0, 0, 0))
    dome("neon", x, y, h, .36, squash=.85, seg=14, to=light)
    for k in range(6):
        a = k * math.pi / 3
        rod("tentacle", (x + .22 * math.cos(a), y + .22 * math.sin(a), h), (x + .27 * math.cos(a), y + .27 * math.sin(a), h - .5), .02, 4)
    lamps.append(three(x, y, h))
    block([(x - .12, y - .12, 0), (x + .12, y + .12, h + .3)])


# ---------------------------------------------------------------- the ten places
def temple(id, x, y, w, d, h, accent, sign, icon=False):
    """A house of big blocks behind a row of columns, with a flat roof to stand on."""
    side = (0 if y > 0 else 180) if abs(y) >= abs(x) else (-90 if x > 0 else 90)
    lw, ld = (w, d) if side in (0, 180) else (d, w)
    b = mat4((x, y, 0), (0, 0, side))
    for k in range(3):  # steps
        e = .9 - k * .3
        box("marble2" if k % 2 else "marble", 0, 0, k * .2, lw + e, ld + e, .2, base=b, bevel=.03, to=solid)
        slab(b, 0, 0, lw + e, ld + e, k * .2, k * .2 + .2)
    box("marble", 0, 0, .6, lw - 1.9, ld - 1.9, h - 1.5, base=b, hit=True, to=solid)
    box("marble2", 0, 0, h - 1.0, lw - .3, ld - .3, .45, base=b, bevel=.06, bottom=True, to=solid)
    box("marble", 0, 0, h - .55, lw, ld, .55, base=b, bevel=.08, bottom=True, to=solid)
    box("slabs", 0, 0, h, lw - .5, ld - .5, .05, base=b)
    slab(b, 0, 0, lw, ld, h - 1.0, h)
    for i, (f, fw) in enumerate(faces(lw, ld)):
        g = b @ f
        n = max(3, round(fw / 2.7))
        for k in range(n if i % 2 == 0 else n - 1):
            px = -fw / 2 + .55 + k * (fw - 1.1) / ((n if i % 2 == 0 else n - 1) - 1 or 1) * (1 if i % 2 == 0 else (fw - 5.4) / (fw - 1.1)) + (0 if i % 2 == 0 else 2.15)
            column(px, .55, .6, .34, h - 1.6, g)
        for k in range(int(fw / .62)):  # a painted band under the roof
            box(accent if k % 2 else "bronze", -fw / 2 + .4 + k * .62, -.02, h - .42, .34, .06, .28, base=g, bottom=True)
        for k in range(1, int((h - 2.2) / 3.0) + 1):  # slits with light in them
            for t in (-1, 1):
                px = t * fw * .2
                box("dark", px, .92, k * 3.0 - .3, .95, .1, 1.5, base=g, bottom=True)
                box("lit" if random.random() < .6 else "teal", px, .89, k * 3.0 - .18, .7, .1, 1.25, base=g, to=light if t > 0 else None, bottom=True)
        if i == 0:
            box("dark", 0, .9, .6, 1.9, .12, 2.9, base=g)
            box("bronze", 0, .84, .6, 1.6, .1, 2.65, base=g)
            tanit(g @ mat4((0, .78, 0)), 0, 1.75, .75, "amber", light)
        else:
            tanit(g @ mat4((0, .93, 0)), 0, 2.0, .9, "marble2")
    # the sea has moved in: weed from the cornice, coral in the corners
    for k in range(7):
        f, fw = random.choice(faces(lw, ld))
        px, l = random.uniform(-fw / 2 + .5, fw / 2 - .5), random.uniform(.7, 1.9)
        leaves(random.choice(("leaf", "algae", "olive")), [(b @ f @ Vector((px + random.uniform(-.2, .2), -.08, h - .5 - l * t / 5))) for t in range(6)], 5, .3, .14, .18)
    for sx, sy in ((1, -1), (-1, -1), (1, 1)):
        p = (sx * (lw / 2 - .75), sy * (ld / 2 - .75) + (1.1 if sy < 0 else -1.5))
        random.choice((staghorn, brain, sponge))(p[0], p[1], h + .04, random.uniform(.55, .75), random.choice(CORALS), base=b)
    signboard(b, lw, ld, h, sign)
    places.append(landing(id, b, x, y, w, d, lw, ld, h, side, icon))
    return b, lw, ld


# ---------------------------------------------------------------- the ground
annulus("seabed", 62, R + 1.5, -.1, seg=72)
annulus("seabed", 25.4, 55.2, 0)
annulus("slabs", 0, 26, .06)
annulus("marble2", 25.5, 26.1, .03, .1)
annulus("slabs", 55.2, 62.2, .02)
for r in (55.0, 62.2):
    annulus("marble", r, r + .35, -.1, .24)
bm = bmesh.new()  # the slope down into the dark
n, prof = 90, ((R + 1.4, -.1), (R + 4, -2.6), (R + 14, -6), (R + 40, -11), (R + 110, -17), (R + 260, -20))
rows = []
for j, (r, z) in enumerate(prof):
    rows.append([bm.verts.new(((r + (math.sin(i * .7 + j) + math.sin(i * 1.9)) * j * .5) * math.cos(2 * math.pi * i / n), (r + (math.sin(i * .7 + j) + math.sin(i * 1.9)) * j * .5) * math.sin(2 * math.pi * i / n),
                              z + (random.uniform(-1, 1) * j * .45 if j else 0))) for i in range(n)])
for p, q in zip(rows, rows[1:]):
    for i in range(n):
        bm.faces.new((p[i], q[i], q[(i + 1) % n], p[(i + 1) % n]))
put(bm, "seabed", solid)
for i in range(48):  # arrows of shells along the current
    a = math.radians(i * 7.5)
    for s in (-1, 1):
        box("rose" if i % 2 else "paper", 58.7 * math.cos(a) - s * .3 * math.cos(a), 58.7 * math.sin(a) - s * .3 * math.sin(a), .03, .7, .22, .04, i * 7.5 + s * 38)
WAYS = [(-112, 55), (-68, 55), (-150, 55), (-30, 55), (167, 55), (13, 55), (132, 55), (48, 55), (90, 43)]
for a, end in WAYS:
    t = math.radians(a)
    q = 26.2
    while q < end - .6:  # an old paved road, with stones missing
        l = random.uniform(1.0, 1.7)
        for s in (-1, 0, 1):
            if random.random() < .88:
                u = s * 1.08
                box(random.choice(("slabs", "slabs", "marble2")), (q + l / 2) * math.cos(t) - u * math.sin(t), (q + l / 2) * math.sin(t) + u * math.cos(t), -.1, l - .08, 1.0, .1 + random.uniform(.03, .08), a + random.uniform(-2, 2), bevel=.03)
        q += l
for r, h, c in ((12.6, .1, "marble2"), (11.6, .14, "slabs")):
    cyl(c, 0, 0, 0, r, h, seg=64, to=solid)
    pillar(0, 0, r, 0, h + .01)
for i in range(16):  # a mosaic sun
    a = math.radians(i * 22.5)
    box(("blue", "coral", "yellow", "teal")[i % 4], 8.6 * math.cos(a), 8.6 * math.sin(a), .13, 3.4, .5, .03, i * 22.5)

# ---------------------------------------------------------------- the places
b, w, d = temple("home", 0, -36, 14, 12, 5, "teal", None)
for s in (-1, 1):
    amphora(s * 5.4, -3.4, 5.04, 1.0, b)

b, w, d = temple("librairie-le-bosphore", 23, -28, 12, 11, 8, "coral", "LIBRAIRIE", True)
for i in range(3):  # scrolls, in a stack
    for k in range(3 - i):
        x = -2.6 + k * .74 + i * .37
        cyl("paper", x, 1.3, 8.4 + i * .62, .36, 1.9, seg=16, base=b, rot=(-90, 0, 0))
        for yy in (1.12, 3.2):
            cyl("trunk", x, yy, 8.4 + i * .62, .12, .2, seg=8, base=b, rot=(-90, 0, 0))
        ring("red", x, 2.2, 8.4 + i * .62, .37, .035, b)

b, w, d = temple("bosphore-statistics", 38, -5, 11, 11, 13, "teal", "STATISTICS", True)
for i, hh in enumerate((1.0, 1.7, 2.5, 3.5)):  # columns that make a chart
    column(-2.9 + i * 1.0, 2.2, 13.04, .3, hh, b, color=("teal", "yellow", "coral", "blue")[i])

b, w, d = temple("bosphore-dispatching", 33, 19, 14, 12, 7, "yellow", "DISPATCHING", True)
box("wreck", -1.8, 1.8, 7.05, 2.6, 1.6, 1.0, base=b, bevel=.05, to=solid)  # a chest of goods
cyl("wreck", -3.1, 1.8, 8.05, .8, 2.6, seg=20, base=b, rot=(0, 90, 0), to=solid)
for x in (-2.9, -1.8, -.7):
    box("amber", x, 1.8, 7.04, .16, 1.68, 1.04, base=b)
    ring("amber", x, 1.8, 8.05, .8, .06, b, (0, 90, 0))
box("amber", -1.8, .95, 7.75, .4, .12, .5, base=b, bevel=.04)
slab(b, -1.8, 1.8, 2.6, 1.6, 7, 8.6)
slab(b, -1.8, 1.8, 2.6, 1.0, 8.6, 8.85)

b, w, d = temple("le-bosphore-rh", 12, 35, 12, 11, 16, "plum", "BOSPHORE RH", True)
cyl("marble", -1.6, 2.0, 16.04, 1.5, .3, seg=30, base=b)  # a sundial, for the hours
cyl("slabs", -1.6, 2.0, 16.34, 1.35, .05, seg=30, base=b)
for k in range(12):
    a = k * math.pi / 6
    box("plum", -1.6 + 1.08 * math.cos(a), 2.0 + 1.08 * math.sin(a), 16.38, .26, .08, .03, math.degrees(a), base=b)
box("bronze", -1.6, 2.1, 16.36, .08, 1.5, 1.0, base=b, rot=(28, 0, 0))
pillar(-1.6, 2.0, 1.5, 16, 16.4, b)

b, w, d = temple("visites-equipe", -13, 34, 12, 11, 11, "blue", "VISITES", True)
cyl("red", -1.6, 2.0, 11.04, .06, 1.9, .62, 18, b)  # a pin on a map in stone
dome("red", -1.6, 2.0, 12.94, .95, b, half=False, seg=20)
dome("paper", -1.6, 1.25, 13.1, .36, b, half=False, seg=14)
cyl("slabs", -1.6, 2.0, 11.04, 1.5, .1, seg=26, base=b)
ring("blue", -1.6, 2.0, 11.16, 1.0, .06, b, (0, 0, 0))

b, w, d = temple("zebra-inventory-scanner", -34, 18, 14, 12, 7, "navy", "INVENTORY", True)
for i in range(4):  # jars to count, in rows
    for k in range(2):
        amphora(-4.1 + i * .95, 1.4 + k * 1.05, 7.04, .82, b, color=("terra", "coral", "sponge")[(i + k) % 3])

b, w, d = temple("pos-finance-backend", -38, -7, 11, 11, 12, "green", "POS + FINANCE", False)
for i in range(3):  # old coins
    for k in range((3, 7, 5)[i]):
        cyl("amber", -.9 + i * 1.15, 2.2, 12.04 + k * .2, .52, .17, seg=22, base=b)
    pillar(-.9 + i * 1.15, 2.2, .5, 12, 12.04 + (3, 7, 5)[i] * .2, b)

b, w, d = temple("about", -22, -28, 12, 11, 9, "yellow", "ABOUT ME")
column(0, 2.2, 9.04, .62, 1.7, b)  # a bust wearing a diving mask
dome("marble", 0, 2.2, 11.6, .62, b, 1.15, 22, False)
cyl("marble", 0, 2.2, 10.7, .5, .5, .3, 16, b)
box("teal", 0, 1.68, 11.45, .95, .3, .42, base=b, bevel=.12, bottom=True)
box("neon", 0, 1.52, 11.52, .78, .06, .28, base=b, bottom=True, to=light)
rod("red", (.66, 2.1, 11.2), (.72, 2.2, 12.7), .07, 8, b)

# the tower in the middle: contact. Same sizes as the lighthouse, see engine.ts.
H = 20
cyl("marble2", 0, 0, 0, 4.4, 1.0, seg=32)
for k in range(5):
    r0, r1 = 3.4 - k * .26, 3.4 - (k + 1) * .26
    cyl("marble" if k % 2 == 0 else "marble2", 0, 0, 1 + k * 3.6, r0, 3.6, r1, 32)
    ring("bronze", 0, 0, 1.12 + k * 3.6, r0, .13, rot=(0, 0, 0))
    for q in range(4):
        a = q * math.pi / 2 + k * .6
        f = mat4(((r0 - .12) * math.cos(a), (r0 - .12) * math.sin(a), 0), (0, 0, math.degrees(a) + 90))
        if k % 2:
            box("dark", 0, -.02, 2.0 + k * 3.6, .7, .14, 1.4, base=f, bottom=True)
            box("lit", 0, -.06, 2.1 + k * 3.6, .5, .1, 1.2, base=f, to=light, bottom=True)
        else:
            tanit(f, 0, 2.6 + k * 3.6, .8, "teal")
cyl("marble2", 0, 0, 19, 2.2, 1.0, 5.4, 32)
cyl("slabs", 0, 0, H, 5.4, .06, seg=32)
for k in range(24):
    a = k * math.pi / 12
    cyl("marble", 5.15 * math.cos(a), 5.15 * math.sin(a), H, .09, .9, .07, 8)
ring("marble", 0, 0, H + .9, 5.15, .1, rot=(0, 0, 0))
cyl("marble", 0, 0, H, 1.5, .9, seg=20)
dome("tentacle", 0, 0, H + 2.2, 1.75, squash=.9, seg=28, to=light)  # a great jellyfish for a lantern
ring("neon", 0, 0, H + 2.2, 1.72, .1, rot=(0, 0, 0), to=light)
for k in range(12):
    a = k * math.pi / 6
    rod("tentacle", (1.4 * math.cos(a), 1.4 * math.sin(a), H + 2.2), (1.1 * math.cos(a + .3), 1.1 * math.sin(a + .3), H + .9), .05, 5)
cyl("bronze", 0, 0, H + 3.7, .1, 2.4, seg=8)
ring("glow", 0, 0, H + 6.6, .62, .11, to=light)
block([(-2.6, -2.6, 0), (2.6, 2.6, 19)])
pillar(0, 0, 4.4, 0, 1.0)
pillar(0, 0, 3.35, 1.0, 19)
pillar(0, 0, 5.35, 19, H + .06)
for k in range(48):
    pillar(5.15 * math.cos(k * math.pi / 24), 5.15 * math.sin(k * math.pi / 24), .2, H, H + .95)
block([(-1.3, -1.3, H), (1.3, 1.3, H + 3.7)])
places.append(dict(id="contact", land=three(0, -3.2, H), ring=three(0, 0, H + 6.6), center=three(0, 0, H), half=[5, 5], turn=0))


# ---------------------------------------------------------------- the city between them
def aqueduct(x, y, n, h, turn):
    """A row of arches, the last one broken."""
    b = mat4((x, y, 0), (0, 0, turn))
    span = 4.4
    for k in range(n + 1):
        px = (k - n / 2) * span
        box("marble2", px, 0, 0, 1.3, 1.5, .5, base=b, bevel=.05)
        box("marble", px, 0, .5, 1.0, 1.2, h - 2.3, base=b, bevel=.04, to=solid)
        slab(b, px, 0, 1.3, 1.5, 0, .5)
        wide(b, px, 0, 1.0, 1.2, .5, h - 1.8)
        if k < n:
            m = 9
            for i in range(m):  # the stones of the arch
                a0, a1 = math.pi * i / m, math.pi * (i + 1) / m
                if k == n - 1 and i in (2, 3, 4):
                    continue
                am = (a0 + a1) / 2
                q = mat4((px + span / 2 + 1.95 * math.cos(am), 0, h - 1.8 + 1.95 * math.sin(am) * .82), (0, 90 - math.degrees(am), 0))
                box("marble" if i % 2 else "marble2", 0, 0, -.32, .68, 1.2, .62, base=b @ q, bevel=.03, bottom=True)
            if k < n - 1:
                box("marble2", px + span / 2, 0, h, span, 1.5, .4, base=b, bevel=.04, bottom=True, to=solid)
                box("marble", px + span / 2, 0, h + .4, span, .3, .35, base=b @ mat4((0, .6, 0)))
                wide(b, px + span / 2, 0, span, 1.5, h, h + .4)


def wreck(x, y, turn):
    """The ribs and half the planks of a round ship, with her mast across her."""
    b = mat4((x, y, .2), (12, 0, turn))
    L = 12.0
    keel = [(-L / 2 + L * k / 12, 0, .35 * abs(k / 6 - 1) ** 3 * 5) for k in range(13)]
    for p, q in zip(keel, keel[1:]):
        rod("wreck2", p, q, .2, 6, b)
    side = lambda u, a: (-L / 2 + L * u, 2.35 * math.sin(math.pi * min(.97, max(.03, u))) ** .55 * math.sin(a), .35 * abs(u * 2 - 1) ** 3 * 5 + 2.5 * (1 - math.cos(a)) * (.75 + .3 * abs(u * 2 - 1)))
    for k in range(1, 12):
        for s in (-1, 1):
            pts = [side(k / 12, s * t * 1.5 / 5) for t in range(6)]
            for p, q in zip(pts, pts[1:]):
                rod("wreck2", p, q, .1, 5, b)
    for j in range(7):  # planks: all of one side, some of the other
        for s in (-1, 1):
            for k in range(12):
                if s > 0 and random.random() < .5 or random.random() < .08:
                    continue
                a0, a1 = s * (j * .21 + .06), s * (j * .21 + .25)
                bm = bmesh.new()
                v = [bm.verts.new(Vector(side(u, a)) * 1.0) for u, a in ((k / 12, a0), ((k + 1) / 12, a0), ((k + 1) / 12, a1), (k / 12, a1))]
                bm.faces.new(v)
                bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.07)
                bm.transform(b)
                put(bm, random.choice(("wreck", "wreck", "wreck2", "plank2")), detail)
    rod("trunk", (-1.5, -1.6, 3.0), (4.5, 5.2, .2), .2, 8, b)
    rod("trunk", (1.8, 3.6, 1.2), (3.6, 1.0, 2.0), .12, 6, b)


for x, y, r, n in ((-19.5, 9.5, 2.6, 7), (19.5, -10.5, 2.6, 7), (47.5, 7.5, 3.0, 9), (-47, -23, 3.2, 10), (-29, 42, 2.8, 8), (35, -37, 3.0, 9), (0, 47.5, 2.6, 7), (-11, -48.5, 2.6, 7)):
    garden(x, y, r, n)
aqueduct(-49.8, 5, 3, 6.4, 90)
aqueduct(49.6, -20, 3, 6.4, 90)
aqueduct(27, 44, 2, 5.6, -28)
aqueduct(-29, -44.5, 2, 5.8, 32)
wreck(11.5, -48.5, 8)
wreck(-43.5, 33, 48)
for x, y, h in ((-20, -9.5, 4.8), (-17.4, -12, 2.2), (19.5, 9.5, 5.4), (22, 7, 2.6), (0, 21.5, 5.2), (3.4, 21, 2.4), (-3.4, 21, 3.4), (42.5, 32, 6.4), (39.5, 34.5, 3), (45, 28.5, 4.2), (-36.5, -36.5, 6.6), (-33.4, -39, 3.2), (-39.5, -33.5, 4.4)):
    column(x, y, 0, .62, h, broken=h < 5)
for x, y, t in ((-23, -13, 20), (23.4, 12, 75), (5.6, 23.4, -15), (38.6, 30, 40), (-40.5, -38.5, 110), (28, -17, 60), (-28.5, 6, 15), (8.5, -23.5, 80), (-46.5, -14, 30)):
    drum(x, y, .6, t)
for i in range(12):  # the ring of the old harbour
    a = math.radians(15 + i * 30)
    lamp(20 * math.cos(a), 20 * math.sin(a), 4.0)
for i in range(24):
    a = math.radians(7.5 + i * 15)
    if abs(i * 15 + 7.5 - 180) > 8:
        lamp(63.4 * math.cos(a), 63.4 * math.sin(a), 3.4)
for a in (0, 60, 120, 180, 240, 300):  # stone benches
    t = math.radians(a)
    b = mat4((14.6 * math.cos(t), 14.6 * math.sin(t), .06), (0, 0, a - 90))
    box("marble", 0, 0, .34, 2.4, .7, .18, base=b, bevel=.05, bottom=True)
    for s in (-1, 1):
        box("marble2", s * .85, 0, 0, .3, .55, .34, base=b, bevel=.04)
    wide(b, 0, 0, 2.4, .7, 0, .58)
for a in (30, 90, 150, 210, 330):  # clams as big as tables
    t = math.radians(a)
    x, y = 15 * math.cos(t), 15 * math.sin(t)
    b = mat4((x, y, .06), (0, 0, a + 90))
    for s, up in ((1, 0), (-1, 52)):
        bm = bmesh.new()
        n, m = 17, 5
        rows = [[bm.verts.new((1.15 * q / m * math.cos(math.pi * i / (n - 1)) * (1 + .05 * (i % 2)), -1.0 * q / m * math.sin(math.pi * i / (n - 1)) * (1 + .05 * (i % 2)), s * -(.42 * math.sin(math.pi * .5 * (1 - q / m) + .0) + .07 * (i % 2) * q / m))) for i in range(n)] for q in range(1, m + 1)]
        for p, q in zip(rows, rows[1:]):
            for i in range(n - 1):
                bm.faces.new((p[i], q[i], q[i + 1], p[i + 1]))
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.06)
        bm.transform(b @ mat4((0, .4, .5), (-up, 0, 0)))
        put(bm, "rose" if s > 0 else "pink", detail)
    dome("paper", x, y, .72, .26, half=False, seg=14, to=light)
    pillar(x, y, .95, 0, .6)

# the causeway, where a pier would be
for k in range(20):
    box("slabs" if k % 3 else "marble2", -65.9 - k * 1.65, 0, .02, 1.58, 4.6, .2, bottom=True, to=solid)
for k in range(6):
    box("slabs" if k % 2 else "marble2", -99.1 - k * 1.7, 0, .02, 1.63, 11, .2, bottom=True, to=solid)
block([(-98.2, -2.3, -.3), (-65, 2.3, .22)])
block([(-108.4, -5.5, -.3), (-98.2, 5.5, .22)])
for k in range(8):
    x = -68 - k * 4.1
    for s in (-1, 1):
        box("marble2", x, s * 1.95, -5, 1.0, .7, 5.1)
        if (k + (s > 0)) % 3:
            column(x, s * 1.9, .2, .26, random.choice((3.6, 3.6, 1.6)), broken=bool(k % 2))
for p in ((-99, -4.6), (-99, 4.6), (-107.5, -4.6), (-107.5, 4.6)):
    lamp(*p, 4.6)
box("marble", -106, 0, .2, 1.6, 1.6, .9, bevel=.05)
block([(-106.8, -.8, 0), (-105.2, .8, 1.1)])
anemone(-106, 0, 1.1, 1.1)


# weed, corals and stones, scattered but never in the way
def free(x, y, m):
    if any(q[0] - m < x < q[3] + m and q[2] - m < -y < q[5] + m for q in boxes):
        return False
    if any(min(p[0] for p in q) - m < x < max(p[0] for p in q) + m and min(p[1] for p in q) - m < y < max(p[1] for p in q) + m for q in late):
        return False
    r, a = math.hypot(x, y), math.atan2(y, x)
    if not 27 < r < 54.2 - m or any(math.hypot(x - v[0], y - v[1]) < 3 + m for v in VENTS):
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


VENTS = [(29.5, 4.5), (-27.5, -17.5), (2.0, 41.8), (-24.5, 27.5), (30.5, -45.5), (-52.0, 20.5)]
for x, y in VENTS:  # springs of bubbles that lift whoever swims into them
    cyl("rock", x, y, 0, 1.7, .5, 1.1, 14)
    ring("dark", x, y, .52, .8, .22, rot=(0, 0, 0))
    ring("neon", x, y, .56, .62, .07, rot=(0, 0, 0), to=light)
    pillar(x, y, 1.5, 0, .5)
    for k in range(5):
        a = k * 1.3
        rock(x + 1.8 * math.cos(a), y + 1.8 * math.sin(a), random.uniform(.25, .5))
scatter(26, 1.4, lambda x, y: kelp(x, y, random.uniform(4.5, 9)))
scatter(12, 2.0, lambda x, y: [kelp(x + .9 * math.cos(k * 2.1), y + .9 * math.sin(k * 2.1), random.uniform(3, 7)) for k in range(3)])
scatter(30, 1.4, lambda x, y: staghorn(x, y, 0, random.uniform(.8, 1.5), random.choice(CORALS)))
scatter(24, 1.4, lambda x, y: brain(x, y, 0, random.uniform(.5, 1.2), random.choice(CORALS)))
scatter(20, 1.3, lambda x, y: sponge(x, y, 0, random.uniform(.7, 1.3), random.choice(CORALS)))
scatter(20, 1.3, lambda x, y: fan(x, y, 0, random.uniform(1.0, 1.9), random.choice(CORALS), random.uniform(0, 180)))
scatter(16, 1.2, lambda x, y: anemone(x, y, 0, random.uniform(.7, 1.2)))
scatter(30, 1.3, lambda x, y: rock(x, y, random.uniform(.5, 1.3)))
scatter(120, .4, lambda x, y: rock(x, y, random.uniform(.07, .3)))
for i in range(80):  # the reef's edge
    a, r = random.uniform(0, 6.28), random.uniform(R + 1.4, R + 4)
    x, y = r * math.cos(a), r * math.sin(a)
    if x > 0 or abs(y) > 4:
        rock(x, y, random.uniform(.7, 1.9), -2.4)
for i in range(16):  # more of the city, further down in the haze
    a, r = random.uniform(0, 6.28), random.uniform(84, 150)
    if abs(math.degrees(a) - 180) > 22:
        for k in range(3):
            column(r * math.cos(a) + k * 4, r * math.sin(a) + random.uniform(-2, 2), -14, 1.1, random.uniform(8, 19), broken=True)

tokens = [three(*p) for p in ((0, -16, 1.1), (-24.6, 2.5, 3.1), (17, -14.6, 1.1), (0, 26, 8.5), (-20, -9.5, 5.9), (49.6, -20, 8.4), (-102.5, 0, 1.4),
                              (6.5, 27.4, 1.1), (43.6, 14.6, 4.1), (15.5, 38.2, 18), (-5.5, -51, 1.1), (3.4, 2.4, H + 1.1))]
loose = []
for k, (x, y) in enumerate(((-12, 14), (-12.7, 14.3), (-12.3, 14.2), (12.4, 13.2), (13.2, 12.8), (-6, -24), (-6.9, -23.8), (-63.4, -5.5), (-63.4, -6.6), (-103, 4.4))):
    loose.append(["Crate", x, 1.6 if k == 2 else .5, -y, random.uniform(-.3, .3)])
for x, y in ((8.2, 22.4), (9.1, 22.8), (-63.2, 6), (-63.6, 7.1)):
    loose.append(["Barrel", x, .6, -y, 0])
for x, y in ((5.4, -22.5), (-24.6, -17.4), (30.5, 8)):
    loose.append(["Ball", x, .5, -y, 0])
loose = [[a if isinstance(a, str) else round(a, 2) for a in p] for p in loose]

bake("reef", ("reef-day", "reef-lamps"), "reef", sky_color=(.30, .52, .66, 1), sky_power=.8, sun_color=(1.0, .98, .86), sun_power=3.4,
     radius=R, tokens=tokens, loose=loose, cats=[], lamps=lamps, grass=[], vents=[three(x, y, .5) for x, y in VENTS])
