"""Builds the city: an island town at dusk, one building per project.

    python city.py              -> ../public/world/city.glb, dusk.webp, lamps.webp
                                   and ../src/world/layout.json
    python city.py --preview p.png    quick render, no bake
    python city.py --size 1024 --samples 16   faster, rougher bake
    python city.py --lamps            bakes lamps.webp again and nothing else

Light is baked twice, once with only the sun and sky and once with only the
lamps and lit windows, so the browser can fade the whole town from dusk to night
without computing a shadow. layout.json carries what the game needs to know:
places, landing spots, grapple rings and collision boxes, in three.js axes.
Run pack.mjs afterwards to compress the models.
"""
import json

from kit import *  # noqa: F403
from kit import C, Matrix, Vector, addon_utils, arg, boxes, bpy, math, np, os, places, random, sys  # noqa: F401


# ---------------------------------------------------------------- pieces
late = []  # solid things that must not change where the planting goes


def pillar(x, y, r, z0, z1, base=None):
    """A round thing, as a few boxes that stay inside it."""
    x, y, _ = (base or Matrix()) @ Vector((x, y, 0))
    n = 5 if r > 1.5 else 2 if r > .6 else 1
    for k in range(n):
        a = math.pi / 2 * (k + 1) / (n + 1)
        late.append([(x - r * math.cos(a), y - r * math.sin(a), z0), (x + r * math.cos(a), y + r * math.sin(a), z1)])


def slab(base, x, y, w, d, z0, z1):
    late.append([(base or Matrix()) @ Vector((x + s * w / 2, y + t * d / 2, z)) for s in (-1, 1) for t in (-1, 1) for z in (z0, z1)])


def wide(base, x, y, w, d, z0, z1):
    """A long thing at any angle, as small boxes that stay close to it."""
    n, m = max(1, round(w / .45)), max(1, round(d / .45))
    u, v = w / n / 2, d / m / 2
    for k in range(n):
        for j in range(m):
            c = (base or Matrix()) @ Vector((x + (2 * k + 1 - n) * u, y + (2 * j + 1 - m) * v, 0))
            late.append([(c.x + s * u, c.y + t * v, z) for s in (-1, 1) for t in (-1, 1) for z in (z0, z1)])


def window(base, x, z, face, w=0.9, h=1.3, shutters=True, lit=None, extra=None):
    """A window on the building's -Y side in `face` coordinates."""
    b = base @ face
    lit = random.random() < 0.42 if lit is None else lit
    box("stone", x, -0.06, z - 0.12, w + 0.3, 0.26, 0.12, base=b)
    box("white", x, -0.05, z + h, w + 0.24, 0.2, 0.12, base=b)
    for s in (-1, 1):
        box("white", x + s * (w / 2 + .03), -0.04, z, 0.08, 0.14, h, base=b)
    if lit:
        box("lit", x, 0.0, z, w, 0.06, h, base=b, to=light)
        if random.random() < .5:  # a curtain drawn to one side
            box("cream", x + random.choice((-1, 1)) * w * .32, -.035, z, w * .3, 0.02, h, base=b)
    else:
        box("glass", x, 0.0, z, w, 0.06, h, base=b)
    box("white", x, -0.03, z, 0.06, 0.08, h, base=b)
    box("white", x, -0.03, z + h * .62, w, 0.08, 0.06, base=b)
    if shutters:
        for s in (-1, 1):
            sx = x + s * (w / 2 + 0.27)
            box("blue", sx, -0.05, z, 0.42, 0.07, h, base=b)
            for k in range(4):
                box("navy", sx, -0.09, z + .14 + k * h / 4.4, 0.3, 0.02, 0.05, base=b)
    if extra == "flowers":
        box("terra", x, -0.26, z - .1, w + .1, 0.28, 0.24, base=b)
        slab(b, x, -.22, w + .2, .44, z - .1, z + .4)
        for k in range(5):
            blobs(random.choice(("pink", "rose", "leaf", "yellow")), x + (k - 2) * w * .22, -.28, z + .2, .15, 2, b)
    elif extra == "ac":
        box("paper", x, -0.3, z - .72, .85, .4, .52, base=b, bevel=.04, bottom=True)
        cyl("metal", x - .12, -.5, z - .46, .19, .02, base=b, rot=(90, 0, 0), seg=10)
        slab(b, x, -.26, .85, .52, z - .72, z - .2)
        rod("metal", (x + .5, -.06, z - .5), (x + .5, -.06, 0.4), .03, base=b)
    elif extra == "balcony":
        box("white", x, -.55, z - .5, w + 1.3, 1.1, .16, base=b, bevel=.03, bottom=True)
        for s in (-1, 1):
            box("white", x + s * (w / 2 + .3), -.3, z - .85, .16, .5, .36, base=b, bottom=True)
        n = 9
        for k in range(n):
            px = x + (k / (n - 1) - .5) * (w + 1.2)
            rod("blue", (px, -1.05, z - .34), (px, -1.05, z + .42), .025, 4, b)
        for s in (-1, 1):
            for yy in (-.7, -.35):
                rod("blue", (x + s * (w / 2 + .6), yy, z - .34), (x + s * (w / 2 + .6), yy, z + .42), .025, 4, b)
            rod("blue", (x + s * (w / 2 + .6), 0, z + .42), (x + s * (w / 2 + .6), -1.05, z + .42), .04, 4, b)
        rod("blue", (x - w / 2 - .6, -1.05, z + .42), (x + w / 2 + .6, -1.05, z + .42), .045, 4, b)
        pot(x + w / 2 + .3, -.75, z - .34, .16, b)
        slab(b, x, -.55, w + 1.3, 1.1, z - .5, z + .5)


def pot(x, y, z, r=.3, base=None, plant=None):
    cyl("terra", x, y, z, r * .75, r * 1.5, r, 10, base=base)
    cyl("coral", x, y, z + r * 1.3, r * 1.12, r * .3, seg=10, base=base)
    plant = plant or random.choice(("bush", "flowers", "agave"))
    if plant == "agave":
        agave(x, y, z + r * 1.5, r * 1.6, base)
        return
    blobs("leaf", x, y, z + r * 2.3, r * 1.15, 5, base, sway=lambda p: .12)
    if plant == "flowers":
        for _ in range(7):
            a = random.uniform(0, 6.28)
            blobs(random.choice(("pink", "rose", "yellow", "paper")), x + math.cos(a) * r * .9, y + math.sin(a) * r * .9, z + r * random.uniform(2.1, 3.3), r * .3, 1, base)


def agave(x, y, z, r, base=None):
    for k in range(9):
        a, up = k * 40 + random.uniform(-8, 8), random.uniform(35, 70)
        cyl(random.choice(("leaf", "cactus", "olive")), x, y, z, r * .13, r * 1.2, .01, 4, base=(base or Matrix()) @ mat4((0, 0, 0)), rot=(0, 90 - up, a))


def lantern(x, z, b):
    box("dark", x, -.14, z + .3, .08, .28, .06, base=b)
    box("lit", x, -.26, z, .18, .18, .28, base=b, to=light)
    cyl("dark", x, -.26, z + .28, .18, .12, .02, 4, base=b)
    cyl("dark", x, -.26, z - .05, .12, .05, seg=4, base=b)
    slab(b, x, -.22, .3, .44, z - .1, z + .5)


def bougainvillea(x, h, b, w=1.5):
    """Climbs a wall from the ground, in the wall's own frame."""
    rod("trunk", (x, -.15, 0), (x + .2, -.12, h * .6), .07, 6, b)
    slab(b, x, -.25, w * 1.3, .5, 0, h + .3)
    for k in range(int(h * 5)):
        t = random.uniform(.25, 1) ** .8
        blobs(random.choice(("pink", "pink", "rose", "leaf")), x + random.uniform(-w, w) * (.35 + t * .6), -.18, h * t, random.uniform(.24, .44), 3, b, sway=lambda p: .1)


def faces(w, d):
    """The four walls as frames whose -Y points outwards, with their width."""
    return [(mat4((0, -d / 2, 0)), w), (mat4((w / 2, 0, 0), (0, 0, 90)), d),
            (mat4((0, d / 2, 0), (0, 0, 180)), w), (mat4((-w / 2, 0, 0), (0, 0, -90)), d)]


def building(id, x, y, w, d, h, wall, accent, sign, icon=False):
    """Square to the grid so that collision stays axis aligned; the front is
    whichever side looks most towards the middle of town."""
    side = (0 if y > 0 else 180) if abs(y) >= abs(x) else (-90 if x > 0 else 90)
    turn = {0: 0, 180: 180, -90: -90, 90: 90}[side]
    lw, ld = (w, d) if turn in (0, 180) else (d, w)
    b = mat4((x, y, 0), (0, 0, turn))
    box(wall, 0, 0, 0, lw, ld, h, base=b, bevel=0.12, hit=True)
    box("white", 0, 0, h - .42, lw + .34, ld + .34, .26, base=b, bevel=.06, bottom=True)
    for k in range(int((lw + .2) / .62)):  # dentils under the cornice, front and back
        for s in (-1, 1):
            box("white", -lw / 2 + .2 + k * .62, s * (ld / 2 + .1), h - .62, .24, .18, .2, base=b, bottom=True)
    box("stone", 0, 0, 0, lw + 0.3, ld + 0.3, 0.7, base=b, bevel=0.06)
    box(accent, 0, 0, h, lw - 0.8, ld - 0.8, 0.06, base=b)
    for sx, sy, a, c in ((0, 1, lw, .4), (0, -1, lw, .4), (1, 0, .4, ld - .82), (-1, 0, .4, ld - .82)):
        box(wall, sx * (lw / 2 - .2), sy * (ld / 2 - .2), h, a, c, 0.5, base=b, bevel=0.05)
        box(accent, sx * (lw / 2 - .2), sy * (ld / 2 - .2), h + 0.5, a + .12 * (sy != 0), c + .12 * (sx == 0), 0.1, base=b)
        slab(b, sx * (lw / 2 - .2), sy * (ld / 2 - .2), a, c, h, h + .6)
    for i, (f, fw) in enumerate(faces(lw, ld)):
        n = int((fw - 1.4) // 2.5)
        for fl in range(int((h - 1.2) // 3)):
            for k in range(n):
                px = (k - (n - 1) / 2) * 2.5
                if i == 0 and fl == 0 and abs(px) < 1.9:
                    continue
                extra = None
                if fl > 0 and i in (0, 2) and k % 2 == (n // 2) % 2:
                    extra = "balcony"
                elif random.random() < .34:
                    extra = "flowers"
                elif i in (1, 3) and fl > 0 and random.random() < .4:
                    extra = "ac"
                window(b, px, 1.5 + fl * 3, f, extra=extra)
        rod("stone", (fw / 2 - .25, -.1, 0), (fw / 2 - .25, -.1, h - .5), .07, 6, b @ f)  # drainpipe
        if h > 6:
            box(accent, 0, 0.0, 3.9, fw + 0.1, 0.12, 0.16, base=b @ f)
    # door under an awning
    f = b @ faces(lw, ld)[0][0]
    box("stone", 0, -0.02, 0, 2.2, 0.2, 2.9, base=f)
    box("blue", 0, -0.08, 0, 1.7, 0.2, 2.6, base=f)
    for s in (-1, 1):
        for r in range(3):
            cyl("dark", s * 0.42, -0.18, 0.7 + r * 0.6, 0.05, 0.04, seg=6, base=f, rot=(90, 0, 0))
    for k in range(6):
        box(accent if k % 2 else "paper", (k - 2.5) * 0.5, -0.75, 2.95, 0.5, 1.5, 0.08, base=f, rot=(18, 0, 0), bottom=True)
    for s in (-1, 1):
        lantern(s * 1.45, 2.1, f)
        pot(s * 1.7, -.7, 0.03, .34, f, "flowers" if s > 0 else "bush")
        block([f @ Vector((s * 1.7 + a, -.7 + c, u)) for a in (-.3, .3) for c in (-.3, .3) for u in (0, .9)])
    box("stone", 0, -.7, 0.02, 2.0, 1.3, .14, base=f, bevel=.03)
    bougainvillea(-lw / 2 + 1.4, min(h, 7) * .8, f)
    bougainvillea(ld / 2 - 1.6, min(h, 6) * .75, b @ faces(lw, ld)[1][0], 1.2)
    # what collects on a roof
    pot(lw / 2 - .9, -ld / 2 + 1.7, h + .06, .28, b)
    pot(-lw / 2 + .85, 0.2, h + .06, .26, b)
    pot(-lw / 2 + .85, -1.2, h + .06, .32, b, "flowers")
    for px, py in ((lw / 2 - .9, -ld / 2 + 1.7), (-lw / 2 + .85, .2), (-lw / 2 + .85, -1.2)):
        pillar(px, py, .4, h, h + .95, b)
    for k in range(3):
        cyl("stone", lw / 2 - .95, -.4 + k * .75, h + .06, .12, .5 + k * .15, seg=8, base=b)
        cyl("metal", lw / 2 - .95, -.4 + k * .75, h + .56 + k * .15, .19, .1, .05, 8, base=b)
        pillar(lw / 2 - .95, -.4 + k * .75, .25, h, h + .66 + k * .15, b)
    if h > 9:
        cyl("paper", -lw / 2 + 2.6, ld / 2 - .95, h + .06, .5, .9, seg=14, base=b)
        dome("stone", -lw / 2 + 2.6, ld / 2 - .95, h + .96, .5, b, .35, 14)
        block([b @ Vector((-lw / 2 + 2.6 + s * .45, ld / 2 - .95 + t * .45, u)) for s in (-1, 1) for t in (-1, 1) for u in (h, h + 1.1)])
    block([f @ Vector((s * 1.55, y, z)) for s in (-1, 1) for y, z in ((0, 2.75), (-1.5, 3.35))])  # the awning, solid enough to stand on
    # sign on the front edge of the roof, readable from both sides
    if sign:
        z = h + 1.5
        L = min(lw - 0.8, len(sign) * 1.0 + 1.2)
        box("dark", 0, -ld / 2 + 0.25, z - 0.25, L, 0.18, 1.7, base=b, bevel=0.03, bottom=True, hit=True)
        for s in (-1, 1):
            box("metal", s * (L / 2 - .5), -ld / 2 + 0.25, h + .5, 0.14, 0.14, 0.9, base=b)
            rod("metal", (s * (L / 2 - .5), -ld / 2 + .3, z + .8), (s * (L / 2 - .5), -ld / 2 + 1.3, h + .05), .04, 4, b)
            slab(b, s * (L / 2 - .5), -ld / 2 + .7, .1, .9, h, h + 1.6)
        for t in (-.12, .12):  # a line of light around the board
            box("lit", 0, -ld / 2 + .25 + t, z - .27, L - .1, .03, .06, base=b, to=light)
        text(sign, "lit", 0, -ld / 2 + 0.14, z + 0.13, 1.25, b, 0.03, light, L - 0.6)
        text(sign, "lit", 0, ld / 2 - 0.36, z + 0.13, 1.25, b @ mat4((0, 0, 0), (0, 0, 180)), 0.03, light, L - 0.6)
    # grapple mast with a glowing ring, back left corner
    mx, my = -lw / 2 + 1.1, ld / 2 - 1.1
    cyl("metal", mx, my, h, 0.28, 0.25, base=b)
    cyl("metal", mx, my, h, 0.1, 4.6, base=b, seg=8)
    pillar(mx, my, .3, h, h + .25, b)
    pillar(mx, my, .14, h, h + 5.95, b)
    pillar(mx, my, .5, h, h + 2.4, b)
    for a in (0, 120, 240):
        rod("dark", (mx, my, h + 3.6), (mx + .8 * math.cos(math.radians(a)), my + .8 * math.sin(math.radians(a)), h + .06), .02, 4, b)
    ring("dark", mx, my, h + 5.2, 0.62, 0.05, base=b, rot=(90, 0, 0))
    ring("glow", mx, my, h + 5.2, 0.62, 0.11, base=b, rot=(90, 0, 0), to=light)
    R = b @ Vector((mx, my, h + 5.2))
    P = b @ Vector((0.6, -ld * 0.12, h))
    p = dict(id=id, land=three(*P), ring=three(*R), center=three(x, y, h), half=[w / 2, d / 2], turn=turn)
    if icon:
        # board for the app icon; the picture itself is applied in the browser
        ix, iy = lw / 2 - 1.9, ld / 2 - 0.9
        box("dark", ix, iy, h + 0.9, 2.7, 0.2, 2.7, base=b, bevel=0.05, bottom=True)
        box("metal", ix, iy, h, 0.2, 0.2, 1.0, base=b)
        block([b @ Vector((ix + s * 1.3, iy + t * .1, h + u)) for s in (-1, 1) for t in (-1, 1) for u in (0, 3.6)])
        p["icon"] = dict(at=three(*(b @ Vector((ix, iy - 0.12, h + 2.25)))), size=2.4)
    places.append(p)
    return b, lw, ld


def palm(x, y, h=4.6, z=0.0):
    lean = random.uniform(-6, 6)
    b = mat4((x, y, z), (0, 0, random.uniform(0, 360)))
    bend = lambda t: math.sin(math.radians(lean)) * h * t * t * 2
    n = 11
    for i in range(n):
        t = i / n
        cyl("trunk" if i % 2 else "wood", bend(t), 0, h * t, 0.17 - 0.05 * t, h / n + .04, 0.24 - .06 * t, 8, base=b)
    top = bend(1)
    for i in range(14):
        a, up = i * 137.5, random.uniform(.55, 1.0) * (1.25 if i < 6 else .75)
        L = random.uniform(2.3, 2.9)
        bm = bmesh.new()
        prev = None
        for k in range(9):
            t = k / 8
            rr, zz = L * t, up * math.sin(t * 2.3) - 1.25 * t * t
            wd = .46 * math.sin(math.pi * min(1, t * .88 + .1)) * (1 if k % 2 else .62)
            row = (bm.verts.new((rr - .18, -wd, zz - .2 * wd / .4)), bm.verts.new((rr, 0, zz + .05)), bm.verts.new((rr - .18, wd, zz - .2 * wd / .4)))
            if prev:
                bm.faces.new((prev[0], row[0], row[1], prev[1]))
                bm.faces.new((prev[1], row[1], row[2], prev[2]))
            prev = row
        bm.transform(b @ mat4((top, 0, h), (0, 0, a)))
        c = (b @ Vector((top, 0, h)))
        put(bm, ("leaf", "green", "olive")[i % 3], detail, lambda p, c=c: ((p - c).length / 2.9) ** 2)
    for k in range(6):  # dates
        a = k * 1.05
        blobs("orange", top + .28 * math.cos(a), .28 * math.sin(a), h - .3, .13, 4, b)
    annulus_soil(x, y, z)
    pillar(top, 0, .55, z + h - .3, z + h + .75, b)
    block([(x - .25, y - .25, z), (x + .25, y + .25, z + h)])


def annulus_soil(x, y, z=0.0, r=.75):
    for k in range(9):
        a = k * .7
        dome("stone", x + r * math.cos(a), y + r * math.sin(a), z + .03, random.uniform(.16, .24), squash=.7, seg=6)


lamps = []


def lamp(x, y, mast=0):
    """A street lamp. A mast on top carries the strings of bulbs above everyone's head."""
    h = 3.5
    if mast:
        cyl("dark", x, y, h + .2, .05, mast - h - .2, .035, 8)
        dome("dark", x, y, mast, .1, half=False, seg=8)
    cyl("dark", x, y, 0, 0.24, 0.3, .16, 8)
    cyl("dark", x, y, 0.3, 0.07, h - .6, .05, 8)
    ring("dark", x, y, 1.1, .1, .035, rot=(0, 0, 0))
    ring("dark", x, y, h - .6, .1, .035, rot=(0, 0, 0))
    dome("lit", x, y, h, 0.26, half=False, seg=10, to=light)
    cyl("dark", x, y, h + .18, .3, .16, .04, 8)
    lamps.append(three(x, y, h))
    block([(x - .12, y - .12, 0), (x + .12, y + .12, max(h + .3, mast + .1))])


def string(p, q, sag=.9, step=.95):
    """A cable of small bulbs between two points."""
    p, q = Vector(p), Vector(q)
    n = max(2, int((q - p).length / step))
    at = lambda t: p.lerp(q, t) - Vector((0, 0, sag * 4 * t * (1 - t)))
    for i in range(n):
        rod("dark", at(i / n), at((i + 1) / n), .014, 3)
        if i:
            c = at(i / n)
            dome("lit", c.x, c.y, c.z - .1, .085, half=False, seg=6, to=light)


def house(x, y, w, d, h, top, rz=0):
    b = mat4((x, y, 0))
    wall = random.choice(["white", "white", "cream"])
    box(wall, 0, 0, 0, w, d, h, base=b, bevel=0.1, hit=True)
    if top == "dome":
        r = min(w, d) * 0.36
        cyl(wall, 0, 0, h, r * 1.08, 0.5, base=b, seg=20)
        dome(random.choice(["blue", "teal"]), 0, 0, h + 0.5, r, b, 0.95, 20)
        pillar(x, y, r * 1.08, h, h + .5)
        for t in (10, 25, 40, 55, 70, 84):  # the dome, in rings
            t = math.radians(t)
            pillar(x, y, r * math.cos(t), h + .5, h + .5 + r * .95 * math.sin(t))
    elif top == "tiles":
        for k in range(10):  # courses of tiles up to a ridge
            box("terra", 0, 0, h + k * .125, w + .5 - k * w * .1, d + .5 - k * d * .1, .15, base=b)
            slab(b, 0, 0, w + .5 - k * w * .1, d + .5 - k * d * .1, h, h + k * .125 + .15)
    else:
        for sx, sy, a, c in ((0, 1, w, .3), (0, -1, w, .3), (1, 0, .3, d - .6), (-1, 0, .3, d - .6)):
            box(wall, sx * (w / 2 - .15), sy * (d / 2 - .15), h, a, c, 0.35, base=b)
            slab(b, sx * (w / 2 - .15), sy * (d / 2 - .15), a, c, h, h + .35)
        box("sand", 0, 0, h, w - .5, d - .5, 0.05, base=b)
        cyl("metal", w / 4, d / 4, h, 0.5, 1.0, base=b, seg=12)
        pillar(w / 4, d / 4, .6, h, h + 1, b)
        for k in range(4):  # washing on a line
            box(random.choice(("paper", "coral", "sky", "yellow", "teal")), -w / 2 + 1.1 + k * (w - 2.2) / 3.4, -d / 4, h + 2.75, .75, .03, .95, base=b,
                bottom=True, sway=lambda p, t=h + 3.7: (t - p.z) * .35)
        rod("dark", (-w / 2 + .5, -d / 4, h + 3.72), (w / 2 - .5, -d / 4, h + 3.72), .015, 3, b)
        for s in (-1, 1):
            rod("wood", (s * (w / 2 - .5), -d / 4, h), (s * (w / 2 - .5), -d / 4, h + 3.8), .05, 5, b)
            pillar(s * (w / 2 - .5), -d / 4, .1, h, h + 3.8, b)
    for i, (f, fw) in enumerate(faces(w, d)):
        n = max(1, int((fw - .8) // 2.2))
        for fl in range(max(1, int((h - .8) // 2.8))):
            for k in range(n):
                if i == 0 and fl == 0 and k == n // 2:
                    g = b @ f
                    px = (k - (n - 1) / 2) * 2.2
                    box("stone", px, -.04, 0, 1.4, .16, 2.3, base=g)
                    box("blue", px, -.09, 0, 1.1, .14, 2.1, base=g)
                    ring("navy", px, -.18, 1.35, .3, .03, base=g)
                    box("stone", px, -.4, 0, 1.6, .7, .14, base=g, bevel=.03)
                    lantern(px + 1.0, 1.75, g)
                    continue
                window(b, (k - (n - 1) / 2) * 2.2, 1.2 + fl * 2.8, f, 0.75, 1.1, extra="flowers" if random.random() < .4 else None)
        box("stone", 0, 0, 0, fw + .16, .16, .4, base=b @ f)
        if i in (0, 1) and random.random() < .6:
            bougainvillea(-fw / 2 + .6, h * .85, b @ f, .8)


# ---------------------------------------------------------------- the town
R = 66
cyl("rock", 0, 0, -4.5, R - 1, 4.3, R + 1.4, 96, caps=False)
annulus("dune", 62, R + 1.45, -.15)
annulus("dune", 25.5, 55.2, 0)
annulus("pave", 0, 26, .06)
annulus("white", 25.6, 26.1, .03, .08)
annulus("asphalt", 55.2, 62.2, .02)
for r in (55.0, 62.2):
    annulus("kerb", r, r + .35, -.1, .24)
annulus("walk", 62.5, R, .1)
for i in range(72):  # centre line
    a = math.radians(i * 5)
    box("paper", 59.7 * math.cos(a), 59.7 * math.sin(a), .025, .16, 2.2, .012, i * 5, to=detail)
# paved ways from the square to the road, between the buildings
WAYS = [(-112, 55), (-68, 55), (-150, 55), (-30, 55), (167, 55), (13, 55), (132, 55), (48, 55), (90, 43)]
for a, end in WAYS:
    t = math.radians(a)
    m = (25.8 + end) / 2
    box("walk", m * math.cos(t), m * math.sin(t), -.1, end - 25.8, 3.2, .135, a, to=solid)
    for s in (-1, 1):
        box("kerb", m * math.cos(t) - s * 1.7 * math.sin(t), m * math.sin(t) + s * 1.7 * math.cos(t), -.1, end - 26.4, .22, .19, a, to=solid)
for r, h, c in ((12.6, .1, "white"), (11.6, .14, "pave")):  # the round step under the lighthouse
    cyl(c, 0, 0, 0, r, h, seg=64, to=solid)
for i in range(16):  # sun rays in the square
    a = i * 22.5
    x, y = 8 * math.cos(math.radians(a)), 8 * math.sin(math.radians(a))
    box("blue" if i % 2 else "terra", x, y, 0.13, 4.4, 0.5, 0.03, rz=a)
    box("yellow", 10.7 * math.cos(math.radians(a + 11.25)), 10.7 * math.sin(math.radians(a + 11.25)), .13, .5, .5, .03, a + 56)

b, w, d = building("home", 0, -36, 14, 12, 5, "white", "terra", None)
for s in (-1, 1):  # terrace furniture and pots
    cyl("terra", s * 5.4, -4.2, 5, 0.4, 0.7, 0.52, 12, base=b)
    dome("leaf", s * 5.4, -4.2, 5.75, 0.7, b, half=False)
    pillar(s * 5.4, -4.2, .65, 5, 6.35, b)
cyl("wood", 4.4, 2.6, 5, 0.9, 0.1, base=mat4((0, 0, 0.8)) @ b)
cyl("dark", 4.4, 2.6, 5, 0.08, 2.9, base=b, seg=8)
pillar(4.4, 2.6, .9, 5, 5.9, b)
pillar(4.4, 2.6, 1.7, 7.7, 8.05, b)
cyl("coral", 4.4, 2.6, 7.7, 1.9, 0.7, 0.05, 12, base=b)

b, w, d = building("librairie-le-bosphore", -22, -27, 12, 11, 8, "cream", "coral", "LIBRAIRIE", True)
z = 8.06
for i, (c, bw, r) in enumerate((("blue", 3.4, 6), ("yellow", 3.0, -9), ("teal", 3.2, 14), ("coral", 2.6, -4))):
    box(c, -1.2, 1.9, z, bw, 2.3, 0.16, r, base=b)
    box("paper", -1.15, 1.9, z + .16, bw - .15, 2.15, 0.36, r, base=b)
    box(c, -1.2, 1.9, z + .52, bw, 2.3, 0.14, r, base=b)
    z += .66
block([b @ Vector((-1.2 + s * 1.85, 1.9 + t * 1.45, u)) for s in (-1, 1) for t in (-1, 1) for u in (8, z)])

b, w, d = building("bosphore-statistics", -37, -6, 11, 11, 13, "white", "teal", "STATISTICS", True)
for i, (hh, c) in enumerate(((1.1, "coral"), (1.9, "yellow"), (2.7, "teal"), (3.9, "blue"))):
    box(c, -3 + i * 1.25, 2.6, 13, 0.95, 0.95, hh, base=b, bevel=0.05, hit=True)

b, w, d = building("bosphore-dispatching", -33, 17, 14, 12, 7, "cream", "yellow", "DISPATCHING", True)
box("red", -1.6, 1.6, 7.55, 3.0, 1.8, 1.8, base=b, bevel=0.08, bottom=True)
box("paper", 0.65, 1.6, 7.55, 1.3, 1.7, 1.25, base=b, bevel=0.15, bottom=True)
box("glass", 0.95, 1.6, 8.15, 0.75, 1.74, 0.5, base=b)
for wx in (-2.4, 0.5):
    for s in (-1, 1):
        cyl("dark", wx, 1.6 + s * 0.95 + 0.12, 7.45, 0.42, 0.24, base=b, rot=(90, 0, 0))
block([b @ Vector((-0.9 + s * 2.2, 1.6 + t, u)) for s in (-1, 1) for t in (-1, 1) for u in (7, 9.3)])
for px, py, s in ((3.2, -3.0, .9), (4.2, -2.6, .7), (3.5, -2.9, .6)):
    box("wood", px, py, 7.06 + (.9 if s == .6 else 0), s, s, s, random.uniform(-20, 20), base=b, bevel=0.03)
    slab(b, px, py, s, s, 7, 7.06 + s + (.9 if s == .6 else 0))

b, w, d = building("le-bosphore-rh", -13, 33, 12, 11, 16, "white", "plum", "BOSPHORE RH", True)
cyl("navy", -1.4, 3.1, 18.2, 1.6, 0.3, base=b, rot=(90, 0, 0), seg=32)
cyl("paper", -1.4, 2.85, 18.2, 1.4, 0.1, base=b, rot=(90, 0, 0), seg=32)
box("dark", -1.4, 2.7, 18.2, 0.13, 0.06, 1.05, base=b, bottom=True)
box("red", -1.0, 2.7, 18.13, 0.8, 0.06, 0.13, base=b, bottom=True)
box("navy", -1.4, 3.1, 16, 0.5, 0.4, 0.9, base=b)
slab(b, -1.4, 3.0, 2.4, .7, 16, 19.75)
slab(b, -1.4, 3.0, 3.2, .7, 17.2, 19.1)

b, w, d = building("visites-equipe", 13, 33, 12, 11, 11, "cream", "blue", "VISITES", True)
cyl("red", -1.4, 2.4, 11.0, 0.05, 1.7, 0.85, 20, base=b)
dome("red", -1.4, 2.4, 12.7, 0.85, b, 1.0, 20)
dome("paper", -1.4, 1.75, 12.8, 0.36, b, half=False)
cyl("navy", -1.4, 2.4, 11.06, 1.3, 0.05, base=b, seg=24)
pillar(-1.4, 2.4, .95, 11, 13.5, b)

b, w, d = building("zebra-inventory-scanner", 33, 17, 14, 12, 7, "white", "navy", "INVENTORY", True)
box("paper", -2.3, 2.95, 6.9, 5.2, 0.1, 3.1, base=b, bottom=True)  # white card behind the bars
xs = -4.6
for i in range(17):  # a barcode standing on the roof
    bw = random.choice([.12, .2, .32])
    if i % 2 == 0:
        box("dark", xs + bw / 2, 2.7, 7, bw, 0.4, 2.6, base=b)
    xs += bw + .06
slab(b, -2.3, 2.75, 5.3, .56, 7, 10)

b, w, d = building("pos-finance-backend", 37, -6, 11, 11, 12, "cream", "green", "POS + FINANCE", False)
box("metal", 1.5, 2.2, 12, 3.4, 2.6, 0.8, base=b, bevel=0.08)
box("dark", 1.5, 2.6, 12.8, 3.0, 1.5, 0.9, base=b, bevel=0.1, rot=(-14, 0, 0))
box("cyan", 1.5, 1.75, 13.05, 2.3, 0.08, 0.7, base=b, rot=(-14, 0, 0), to=light, bottom=True)
for i in range(3):
    for k in range(5):
        cyl("yellow", -1.6 + i * .1, 2.0 + i * 0.95, 12.06 + k * .16, 0.42, 0.13, base=b, seg=18)
    pillar(-1.6 + i * .1, 2.0 + i * .95, .42, 12, 12.83, b)
block([b @ Vector((1.5 + s * 1.7, 2.2 + t * 1.3, u)) for s in (-1, 1) for t in (-1, 1) for u in (12, 13.8)])

b, w, d = building("about", 22, -27, 12, 11, 9, "white", "yellow", "ABOUT ME")
box("navy", 0.6, 2.2, 9.8, 2.6, 2.6, 0.16, 20, base=b, bottom=True)  # graduation cap
cyl("navy", 0.6, 2.2, 9.05, 0.95, 0.8, base=b, seg=20)
cyl("yellow", 1.75, 1.35, 9.15, 0.05, 0.75, base=b, seg=6)
dome("yellow", 1.75, 1.35, 9.15, 0.14, b, half=False, seg=8)
block([b @ Vector((0.6 + s * 1.5, 2.2 + t * 1.5, u)) for s in (-1, 1) for t in (-1, 1) for u in (9, 9.98)])

# lighthouse in the middle: contact
H = 20
cyl("stone", 0, 0, 0, 4.4, 1.0, seg=32)
for k in range(5):
    r0, r1 = 3.4 - k * .26, 3.4 - (k + 1) * .26
    cyl("white" if k % 2 == 0 else "blue", 0, 0, 1 + k * 3.6, r0, 3.6, r1, 32)
cyl("stone", 0, 0, 19, 2.2, 1.0, 5.4, 32)
cyl("terra", 0, 0, H, 5.4, 0.06, seg=32)
for k in range(24):
    a = k * math.pi / 12
    cyl("dark", 5.15 * math.cos(a), 5.15 * math.sin(a), H, 0.05, 0.9, seg=6)
ring("dark", 0, 0, H + .9, 5.15, 0.07, rot=(0, 0, 0))
cyl("white", 0, 0, H, 1.5, 0.9, seg=20)
cyl("lit", 0, 0, H + .9, 1.15, 1.9, seg=16, to=light)
for k in range(8):
    a = k * math.pi / 4
    cyl("dark", 1.25 * math.cos(a), 1.25 * math.sin(a), H + .9, 0.06, 1.9, seg=6)
cyl("blue", 0, 0, H + 2.8, 1.8, 0.25, seg=20)
dome("blue", 0, 0, H + 3.05, 1.5, squash=.9)
cyl("metal", 0, 0, H + 4.2, 0.08, 2.0, seg=6)
ring("glow", 0, 0, H + 6.6, 0.62, 0.11, to=light)
block([(-2.6, -2.6, 0), (2.6, 2.6, 19)])
pillar(0, 0, 12.6, 0, .1)
pillar(0, 0, 11.6, 0, .15)
pillar(0, 0, 4.4, 0, 1.0)
pillar(0, 0, 3.35, 1.0, 19)
pillar(0, 0, 5.35, 19, H + .06)
for k in range(48):  # the railing
    pillar(5.15 * math.cos(k * math.pi / 24), 5.15 * math.sin(k * math.pi / 24), .2, H, H + .95)
block([(-1.3, -1.3, H), (1.3, 1.3, H + 4)])
places.append(dict(id="contact", land=three(0, -3.2, H), ring=three(0, 0, H + 6.6), center=three(0, 0, H), half=[5, 5], turn=0))

# small houses, trees and lamps
HOUSES = [(-11, -47, 6, 5, 4, "dome"), (11, -47, 6, 5, 4, "tiles"), (-34, -36, 7, 6, 4.5, "flat"), (34, -36, 7, 6, 4.5, "dome"),
          (-47, -20, 6, 6, 4, "tiles"), (47, -20, 6, 6, 4, "flat"), (-49, 5, 5.5, 6, 5, "dome"), (49, 5, 5.5, 6, 5, "tiles"),
          (-42, 32, 6, 6, 4.5, "flat"), (42, 32, 6, 6, 4.5, "dome"), (-25, 43, 7, 5.5, 5, "tiles"), (25, 43, 7, 5.5, 5, "flat"),
          (0, 47, 7, 6, 6, "dome"), (-19, 10, 5, 5, 4, "dome"), (19, 10, 5, 5, 4.6, "tiles"), (-19, -9, 5, 5, 4.6, "flat"),
          (19, -9, 5, 5, 4, "dome"), (0, 21, 6, 5, 5, "flat")]
for h in HOUSES:
    house(*h)
TREES = [(-9, -26.5), (9, -26.5), (-13.5, 3), (13.5, 3), (-7, 15), (7, 15), (-29, 3), (28.6, 2.4), (-26, -14), (26.5, -14.5), (-46, 20.5),
         (46, 20.5), (-16, 46), (16, 46), (-5, -51), (4.5, -51.5), (-52.5, -7), (52.5, -8), (-23.5, 20), (23.5, 20), (-41, -30), (41, -30)]
for x, y in TREES:
    palm(x, y, random.uniform(4.4, 6.2))
for i in range(12):  # lamps around the square, with bulbs strung to the lighthouse and to each other
    a = math.radians(15 + i * 30)
    p = (20 * math.cos(a), 20 * math.sin(a))
    lamp(*p, 8)
    q = (20 * math.cos(a + math.pi / 6), 20 * math.sin(a + math.pi / 6), 7.95)
    string((*p, 7.95), q, .45)
    if i % 2 == 0:
        string((*p, 7.95), (2.9 * math.cos(a), 2.9 * math.sin(a), 12.5), 1.2)
for i in range(24):
    a = math.radians(7.5 + i * 15)
    if abs(i * 15 + 7.5 - 180) > 8:
        lamp(63.4 * math.cos(a), 63.4 * math.sin(a))
for i in range(56):  # bollards along the sea
    a = 2 * math.pi * i / 56
    x, y = 65.4 * math.cos(a), 65.4 * math.sin(a)
    if x < 0 and abs(y) < 4.5:
        continue
    cyl("white", x, y, .1, .26, .8, .2, 10)
    dome("blue", x, y, .9, .24, seg=10)
    block([(x - .25, y - .25, 0), (x + .25, y + .25, 1.1)])


def bench(x, y, rz):
    b = mat4((x, y, .06), (0, 0, rz))
    for k in range(3):
        box("plank", 0, -.24 + k * .22, .5, 2.2, .18, .07, base=b, to=detail, bottom=True)
        box("plank", 0, .38 + k * .05, .68 + k * .22, 2.2, .06, .17, base=b, to=detail, bottom=True)
    for s in (-1, 1):
        box("dark", s * .85, 0, 0, .09, .6, .5, base=b)
        rod("dark", (s * .85, .32, .45), (s * .85, .5, 1.3), .035, 4, b)
    wide(b, 0, -.05, 2.2, .6, 0, .61)
    wide(b, 0, .43, 2.2, .14, 0, 1.36)


def parasol(x, y, color, z=0.06, r=1.7):
    cyl("wood", x, y, z, .05, 3.8, seg=6)
    pillar(x, y, .1, z, z + 3.2)
    pillar(x, y, r * .95, z + 3.15, z + 3.5)
    pillar(x, y, r * .5, z + 3.5, z + 3.85)
    n = 12
    for k in range(n):  # striped cloth, one gore at a time
        bm = bmesh.new()
        a, c = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        P = lambda t, rr, zz: bm.verts.new((x + rr * math.cos(t), y + rr * math.sin(t), z + zz))
        top, e1, e2 = P((a + c) / 2, .001, 3.95), P(a, r, 3.35), P(c, r, 3.35)
        f1, f2 = P(a, r + .02, 3.15), P(c, r + .02, 3.15)
        bm.faces.new((top, e1, e2))
        bm.faces.new((e1, f1, f2, e2))
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.03)
        put(bm, color if k % 2 else "paper", detail, lambda p: max(0, Vector((p.x - x, p.y - y)).length / r - .6) * .12)


def cafe(x, y, color):
    parasol(x, y, color)
    cyl("paper", x, y, .8, .62, .06, seg=16, to=detail)
    cyl("dark", x, y, .06, .3, .06, seg=10)
    for k in range(3):
        a = k * 2.1 + x
        b = mat4((x + 1.15 * math.cos(a), y + 1.15 * math.sin(a), .06), (0, 0, math.degrees(a) - 90))
        box("blue", 0, 0, .46, .5, .48, .06, base=b, bottom=True)
        pillar(*(b @ Vector((0, 0, 0))).xy, .3, 0, .58)
        wide(b, 0, .24, .5, .1, 0, 1.16)
        box("blue", 0, .24, .7, .5, .05, .4, base=b, bottom=True)
        for s in (-1, 1):
            for t in (-1, 1):
                rod("blue", (s * .2, t * .2, 0), (s * .2, t * .2, .7 if t > 0 else .46), .02, 4, b)
    for k in range(2):  # mint tea
        cyl("teal", x - .2 + k * .4, y + .1 - k * .2, .86, .07, .13, .09, 8)
    block([(x - .3, y - .3, 0), (x + .3, y + .3, 1.02)])


def stall(x, y, rz, color, goods):
    b = mat4((x, y, .06), (0, 0, rz))
    box("wood", 0, 0, 0, 3.4, 1.3, .8, base=b, bevel=.03, to=detail)
    for k in range(6):
        box("plank2", -1.42 + k * .57, -.67, .05, .06, .03, .72, base=b)
    for k, g in enumerate(goods):  # crates of fruit, tilted to the buyer
        cb = b @ mat4((-1.1 + k * 1.1, -.1, .84), (14, 0, 0))
        box("plank", 0, 0, 0, 1.0, .95, .16, base=cb, to=detail)
        for u in range(5):
            for v in range(4):
                blobs(g, -.38 + u * .19, -.33 + v * .22, .2 + random.uniform(0, .05), .115, 1, cb)
    for sx in (-1, 1):
        for sy in (-1, 1):
            rod("wood", (sx * 1.65, sy * .7, 0), (sx * 1.65, sy * .7, 3.9 if sy > 0 else 3.55), .05, 5, b)
    for k in range(8):
        box(color if k % 2 else "paper", -1.57 + k * .45, -.1, 3.65, .45, 1.9, .05, base=b, rot=(11, 0, 0), bottom=True, to=detail)
        box(color if k % 2 else "paper", -1.57 + k * .45, -1.05, 3.28, .45, .03, .26, base=b, bottom=True, sway=lambda p: .05)
    dome("lit", 0, 0, 3.45, .12, b, half=False, seg=8, to=light)
    wide(b, 0, 0, 3.4, 1.35, 0, 1.3)
    wide(b, 0, -.1, 3.6, 1.8, 3.35, 3.95)
    for sx in (-1, 1):
        for sy in (-1, 1):
            pillar(sx * 1.65, sy * .7, .08, 0, 3.6, b)



for a in (0, 60, 120, 180, 240, 300):
    t = math.radians(a)
    bench(14.6 * math.cos(t), 14.6 * math.sin(t), a - 90)
for a in (30, 90, 150, 210, 330):
    t = math.radians(a)
    x, y = 15 * math.cos(t), 15 * math.sin(t)
    cyl("white", x, y, .06, .95, .7, 1.1, 12, to=detail)
    cyl("trunk", x, y, .7, 1.0, .08, seg=12, to=detail)
    blobs("leaf", x, y, 1.15, .8, 7, sway=lambda p: .1)
    for _ in range(12):
        t2 = random.uniform(0, 6.28)
        blobs(random.choice(("pink", "rose", "yellow", "paper")), x + .75 * math.cos(t2), y + .75 * math.sin(t2), random.uniform(1.0, 1.7), .15, 2)
    block([(x - .9, y - .9, 0), (x + .9, y + .9, 1.85)])
for x, y, c in ((14.5, -17.6, "coral"), (18.6, -16.4, "blue"), (21.6, -18.6, "yellow")):
    cafe(x, y, c)
stall(-14.2, 16.4, 135, "terra", ("orange", "red", "yellow"))
stall(-10.4, 19.6, 155, "blue", ("cactus", "orange", "plum"))
stall(14.2, 16.4, 45, "teal", ("yellow", "red", "olive"))
for x, y, rz in ((-17, -17.4, 40), (-20.5, -18.8, 15)):  # second-hand books outside the bookshop
    b = mat4((x, y, .06), (0, 0, rz))
    box("wood", 0, 0, 0, 2.2, .7, .75, base=b, to=detail)
    for k in range(16):
        box(random.choice(("red", "blue", "teal", "yellow", "plum", "coral", "navy")), -.98 + k * .13, 0, .75, .11, .46, random.uniform(.34, .5), base=b,
            rot=(random.uniform(-6, 6), random.uniform(-8, 8), 0))
    wide(b, 0, 0, 2.2, .7, 0, 1.25)
wx, wy = -8.2, 23.6  # an old well
cyl("stone", wx, wy, 0, 1.0, .9, seg=14, to=detail)
cyl("navy", wx, wy, .9, .72, .02, seg=14)
for s in (-1, 1):
    rod("wood", (wx + s * .9, wy, .8), (wx + s * .9, wy, 2.4), .06, 5)
rod("wood", (wx - 1.1, wy, 2.4), (wx + 1.1, wy, 2.4), .07, 6)
cyl("wood", wx, wy, 1.2, .2, .35, .24, 8)
rod("dark", (wx, wy, 1.5), (wx, wy, 2.4), .015, 3)
block([(wx - .9, wy - .9, 0), (wx + .9, wy + .9, 2.5)])

# the pier and its fishing gear
for k in range(38):
    box("plank" if k % 3 else "plank2", -65.6 - k * .88, 0, .06, .8, 4.6, .16, random.uniform(-.7, .7), bottom=True, to=solid)
for k in range(12):
    box("plank" if k % 2 else "plank2", -98.6 - k * .84, 0, .06, .78, 11, .16, random.uniform(-.5, .5), bottom=True, to=solid)
block([(-98.2, -2.3, -.3), (-65, 2.3, .22)])
block([(-108.3, -5.5, -.3), (-98.2, 5.5, .22)])
posts = [-67 - k * 4.1 for k in range(9)]
for x in posts:
    for s in (-1, 1):
        ys = s * (5.3 if x < -98 else 2.2)
        cyl("trunk", x, ys, -4, .2, 5.1, seg=8)
        cyl("paper", x, ys, 1.1, .21, .07, seg=8)
        block([(x - .2, ys - .2, 0), (x + .2, ys + .2, 1.2)])
        if x - 4.1 > -98:
            sag = lambda t: .95 - .9 * t * (1 - t)
            for u in range(4):
                rod("straw", (x - 4.1 * u / 4, ys, sag(u / 4)), (x - 4.1 * (u + 1) / 4, ys, sag((u + 1) / 4)), .035, 4)
            slab(None, x - 2.05, ys, 4.1, .1, 0, 1)
for p in ((-99, -4.6), (-99, 4.6), (-107.5, -4.6), (-107.5, 4.6)):
    lamp(*p, 7)
for p, q in (((-99, -4.6), (-99, 4.6)), ((-107.5, -4.6), (-107.5, 4.6)), ((-99, 4.6), (-107.5, 4.6)), ((-99, -4.6), (-107.5, -4.6))):
    string((*p, 6.95), (*q, 6.95), .45)
bench(-106.6, 0, 90)
parasol(-104.5, 3.4, "coral", .2)
for k in range(5):  # nets, floats and a rod
    ring("teal", -100.4, -3.2, .3 + k * .11, .75 - k * .07, .08, rot=(0, 0, 0))
pillar(-100.4, -3.2, .8, .2, 1)
slab(None, -101, -4.2, 1.8, .4, .2, .95)
for k in range(4):
    dome(("orange", "red", "yellow", "orange")[k], -101.7 + k * .45, -4.2, .42, .22, half=False, seg=10)
rod("wood", (-107.9, 2.6, .2), (-109.8, 3.2, 3.0), .03, 4)
rod("paper", (-109.8, 3.2, 3.0), (-110.1, 3.3, -2.2), .008, 3)

# parked cars
for a, kind, c in ((-99, "car", "sky"), (-121, "car", "red"), (-14, "taxi", "yellow"), (29, "car", "paper"), (76, "car", "teal"), (152, "car", "coral"), (203, "car", "navy")):
    t = math.radians(a)
    b = mat4((56.4 * math.cos(t), 56.4 * math.sin(t), .03), (0, 0, a + 90))
    car(kind, c, b)
    wide(b, 0, 0, 3.7, 1.75, 0, 1.0)
    wide(b, -.2, 0, 1.9, 1.5, 1.0, 1.75 if kind == "taxi" else 1.55)


# planting: scattered at random, but never in a door, a wall or a path
def free(x, y, m):
    if any(b[0] - m < x < b[3] + m and b[2] - m < -y < b[5] + m for b in boxes):
        return False
    r, a = math.hypot(x, y), math.atan2(y, x)
    if not 27 < r < 54.2 - m:
        return False
    for w, end in WAYS:
        da = (a - math.radians(w) + math.pi) % (2 * math.pi) - math.pi
        if abs(da) < 1.2 and abs(r * math.sin(da)) < 1.9 + m and r < end + 1:
            return False
    return True


def cactus(x, y):
    pads = [((0, 0, .45), .42)]
    for k in range(8):
        (px, py, pz), pr = random.choice(pads[-4:])
        pads.append(((px + random.uniform(-.45, .45), py + random.uniform(-.2, .2), pz + pr * random.uniform(.9, 1.3)), pr * random.uniform(.72, .95)))
    pillar(x, y, .5, 0, max(pz + pr for (_, _, pz), pr in pads) - .1)
    for (px, py, pz), pr in pads:
        pillar(x + px, y + py, pr * .8, max(0, pz - pr), pz + pr)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=pr)
        bm.transform(mat4((x + px, y + py, pz), (0, 0, random.uniform(-50, 50)), (.8, .28, 1)))
        put(bm, "cactus", detail)
        if random.random() < .6:
            blobs(random.choice(("red", "orange", "yellow")), x + px, y + py, pz + pr, .09, 1)


def tree(x, y, kind):
    if kind == "cypress":
        h = random.uniform(4.5, 7)
        cyl("trunk", x, y, 0, .14, .8, seg=6)
        for k in range(5):
            cyl("leaf" if k % 2 else "green", x, y, .5 + k * h / 6.5, .85 - k * .13, h / 3.2, .05, 9, to=detail)
        pillar(x, y, .8, 0, .5 + 4.7 * h / 6.5)
        leaves("leaf", [(x + math.cos(k * 2.4) * (.72 - k * .022), y + math.sin(k * 2.4) * (.72 - k * .022), .9 + k * h / 34) for k in range(30)], 5, .34, .3, .04)
    else:
        tips = []

        def branch(p, d, length, r, depth):
            """A fractal: every branch splits into three smaller copies of itself."""
            q = p + d * length
            rod("trunk", p, q, r, 7 if depth == 4 else 5 if depth == 3 else 3, sway=(lambda v: .05) if depth < 3 else None)
            if depth < 3:
                tips.append(q)
            if depth == 1:
                return
            side = d.orthogonal().normalized()
            turn = random.uniform(0, 6.28)
            for k in range(3):
                out = Matrix.Rotation(turn + k * 2.1, 3, d) @ side
                branch(q, (d + out * random.uniform(.6, 1.0) + Vector((0, 0, .12))).normalized(), length * random.uniform(.62, .8), r * .58, depth - 1)

        lean = Vector((random.uniform(-.15, .15), random.uniform(-.15, .15), 1)).normalized()
        branch(Vector((x, y, -.05)), lean, random.uniform(2.5, 2.9), .2, 4)  # he walks below the lowest branches
        pillar(x + lean.x * 1.7, y + lean.y * 1.7, .3, 1, 2.6)
        pillar(x, y, .3, 3, max(q.z for q in tips) + .3)
        a, b = kind
        leaves(a, tips, 10, .32, .42, .13)
        leaves(b, tips[::2], 10, .28, .45, .15)
    block([(x - .2, y - .2, 0), (x + .2, y + .2, 3)])


def bush(x, y):
    r = random.uniform(.4, .75)
    a, b = random.choice((("leaf", "green"), ("green", "olive"), ("olive", "cactus")))
    blobs(a, x, y, .3, r * .8, 4, sway=lambda p: .06)
    pillar(x, y, r * .75, 0, .4 + r * .9)
    leaves(b, [(x + math.cos(k) * r * .5, y + math.sin(k) * r * .5, .3 + r * .35) for k in range(0, 6, 2)] + [(x, y, .35 + r * .6)], 16, .26, r * .75, .1)


def scatter(n, margin, fn):
    k = 0
    for _ in range(n * 30):
        r, a = 54 * math.sqrt(random.random()), random.uniform(0, 6.28)
        x, y = r * math.cos(a), r * math.sin(a)
        if free(x, y, margin):
            fn(x, y)
            k += 1
            if k == n:
                return


def tuft(x, y):
    for _ in range(7):
        cyl(random.choice(("straw", "olive", "green")), x + random.uniform(-.15, .15), y + random.uniform(-.15, .15), 0, .04, random.uniform(.35, .7), .005, 3,
            rot=(random.uniform(5, 28), 0, random.uniform(0, 360)))


def spiky(x, y, r):
    agave(x, y, .02, r)
    pillar(x, y, r * .8, 0, max(.75, r * .85))


wild[0] = 1
scatter(30, 1.5, lambda x, y: tree(x, y, random.choice(("cypress", ("olive", "cactus"), ("olive", "green"), ("leaf", "green")))))
scatter(26, .9, cactus)
scatter(34, .8, lambda x, y: spiky(x, y, random.uniform(.6, 1.1)))
scatter(60, .7, bush)
scatter(170, .3, tuft)
wild[0] = 0
# Leaf cards the browser plants: x, z, turn, and how much sun reaches the spot.
TO_SUN = (-.522, .53, .668)
grass = []


def sunlit(x, z):
    for k in range(1, 28):
        px, py, pz = (p + d * k * .8 for p, d in zip((x, .3, z), TO_SUN))
        if any(b[0] < px < b[3] and b[1] < py < b[4] and b[2] < pz < b[5] for b in boxes):
            return 0
    return 1


def meadow(x, y):
    for _ in range(9):  # they come in patches
        u, v = x + random.gauss(0, .75), y + random.gauss(0, .75)
        if free(u, v, .25):
            grass.append([round(u, 2), round(-v, 2), round(random.uniform(0, 3.14), 2), sunlit(u, -v)])


scatter(150, .5, meadow)
scatter(90, .3, lambda x, y: dome(random.choice(("stone", "rock", "cream")), x, y, -.03, random.uniform(.08, .3), squash=.6, seg=6))
for i in range(90):  # rocks and boulders along the shore
    a = random.uniform(0, 2 * math.pi)
    r = random.uniform(R + .9, R + 5)
    x, y = r * math.cos(a), r * math.sin(a)
    if not (x < 0 and abs(y) < 3.5):
        blobs(random.choice(["rock", "stone", "trunk"]), x, y, -2.4 + random.uniform(-.4, .3), random.uniform(.7, 1.9), 3, squash=.7, to=detail)

# skills to collect, floating a metre up
tokens = [three(*p) for p in ((0, -16, 1.1), (-22, 8.4, 1.1), (17, -12.6, 1.1), (0, 21, 6.4), (-19, -9, 6), (47, -20, 5.4), (-102.5, 0, 1.4),
                              (0, 38.6, 1.1), (44.6, 11.4, 1.1), (-16.6, 36.5, 17.4), (-11.5, -52, 1.1), (3.4, 2.4, H + 1.1))]
# things to knock over: [node, x, up, z, turn]
loose = []
for k, (x, y) in enumerate(((-12, 14), (-12.7, 14.3), (-12.3, 14.2), (17, 13), (17.8, 12.6), (-6, -24), (-6.9, -23.8), (-63.4, -5.5), (-63.4, -6.6), (-103, 4.6))):
    loose.append(["Crate", x, 1.6 if k == 2 else .5, -y, random.uniform(-.3, .3)])
for x, y in ((9.6, 21), (10.5, 21.4), (10, 22.2), (-63.2, 6), (-63.6, 7.1), (30, -35)):
    loose.append(["Barrel", x, .6, -y, 0])
for x, y in ((5.4, -22.5), (-24.6, -17.4), (30.5, 8)):
    loose.append(["Ball", x, .5, -y, 0])
for k in range(7):
    t = math.radians(-96 + k * 1.7)
    loose.append(["Cone", 64.2 * math.cos(t), .55, -64.2 * math.sin(t), 0])
loose = [[a if isinstance(a, str) else round(a, 2) for a in p] for p in loose]
cats = [[*three(8.6, -30.6, 0), 2.4], [*three(14.6, .2, .66), 1.2], [*three(-19, -11.0, 4.7), 3.1], [*three(-101, 1.6, .22), 1.6]]

# ---------------------------------------------------------------- output
city, fine, glow = finish(solid, "City"), finish(detail, "Detail"), finish(light, "Glow", 2.2)
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
print("triangles", tris(city), tris(fine), tris(glow), "boxes", len(boxes))
order = ["home", "librairie-le-bosphore", "bosphore-statistics", "bosphore-dispatching", "le-bosphore-rh", "visites-equipe",
         "zebra-inventory-scanner", "pos-finance-backend", "about", "contact"]
for p in late:
    block(p)
places.sort(key=lambda p: order.index(p["id"]))
json.dump(dict(radius=R, places=places, tokens=tokens, loose=loose, cats=cats, lamps=lamps, grass=grass, boxes=boxes),
          open(os.path.join(HERE, "../src/world/layout.json"), "w"), separators=(",", ":"))

addon_utils.enable("cycles")
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.use_denoising = True
sc.view_settings.view_transform = "Standard"
wd = bpy.data.worlds.new("w")
sc.world = wd
sky = wd.node_tree.nodes["Background"]
sky.inputs[0].default_value = (0.46, 0.47, 0.86, 1)
sky.inputs[1].default_value = 0.62
bpy.ops.object.light_add(type="SUN", rotation=(math.radians(58), 0, math.radians(-38)))
sun = bpy.context.object.data
sun.energy, sun.angle, sun.color = 4.0, 0.02, (1.0, 0.66, 0.39)

if "--preview" in sys.argv:
    sc.cycles.samples = 24
    sc.render.resolution_x, sc.render.resolution_y = 1400, 800
    bpy.ops.object.camera_add(location=(arg("--cx", 60.0), arg("--cy", -92.0), arg("--cz", 58.0)))
    cam = bpy.context.object
    cam.data.lens = arg("--lens", 34.0)
    cam.rotation_euler = (Vector((0, arg("--ty", -2.0), 4)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sc.render.filepath = os.path.abspath(arg("--preview", ""))
    bpy.ops.render.render(write_still=True)
    sys.exit()

# ---------------------------------------------------------------- bake
size = arg("--size", 2048)
SCALE = 2.6  # brightest value kept; the browser multiplies it back


def only(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


only(city)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=1.2 / size, margin_method="FRACTION", scale_to_bounds=False)
bpy.ops.object.mode_set(mode="OBJECT")
img = bpy.data.images.new("light", size, size, float_buffer=True, alpha=False)
img.colorspace_settings.name = "Non-Color"
nt = city.data.materials[0].node_tree
node = nt.nodes.new("ShaderNodeTexImage")
node.image = img
nt.nodes.active = node
fine.data.color_attributes.new("Light", "FLOAT_COLOR", "CORNER")
fine.data.color_attributes.active_color = fine.data.color_attributes["Light"]
bk = sc.render.bake
bk.use_pass_direct = bk.use_pass_indirect = True
bk.use_pass_color = False
bk.margin = 4
from PIL import Image  # noqa: E402

corner = {}
glowing = glow.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
again = "--lamps" in sys.argv  # redo only the lamp map of an unchanged town
for name, day in (("dusk", 1), ("lamps", 0)):
    if again and day:
        continue
    if not day:  # small, dim sources need samples more than they need pixels
        size //= 2
        img.scale(size, size)
    sun.energy, sky.inputs[1].default_value, glowing.default_value = (4.0, .62, 0) if day else (0, 0, 9)
    only(city)
    sc.cycles.samples = arg("--samples", 64) * (1 if day else 4)
    bk.target = "IMAGE_TEXTURES"
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    rgb = np.clip(px.reshape(size, size, 4)[::-1, :, :3] / SCALE, 0, 1)
    srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - 0.055)
    pic = Image.fromarray((srgb * 255 + 0.5).astype(np.uint8))
    pic.save(os.path.join(OUT, name + ".webp"), quality=84, method=6)
    if again:
        sys.exit()
    only(fine)
    sc.cycles.samples = arg("--samples", 64) * 4
    bk.target = "VERTEX_COLORS"
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    at = fine.data.color_attributes["Light"].data
    a = np.empty(len(at) * 4, np.float32)
    at.foreach_get("color", a)
    corner[name] = a.reshape(-1, 4)[:, :3].copy()
    print("baked", name, corner[name].mean())
nt.nodes.remove(node)
# small things carry colour times dusk light, and the lamplight in alpha
at = fine.data.color_attributes["Color"].data
a = np.empty(len(at) * 4, np.float32)
at.foreach_get("color", a)
a = a.reshape(-1, 4)
a[:, :3] *= corner["dusk"] / SCALE
a[:, 3] = np.clip(corner["lamps"].max(axis=1) / SCALE, 0, 1) ** .5
at.foreach_set("color", a.ravel())
fine.data.color_attributes.remove(fine.data.color_attributes["Light"])
fine.data.color_attributes.active_color = fine.data.color_attributes["Color"]
for o in (city, fine, glow):
    encode(o)
export((city, fine, glow), "city.glb")
