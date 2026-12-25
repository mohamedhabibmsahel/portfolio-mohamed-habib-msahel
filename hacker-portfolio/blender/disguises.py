"""Things a player can turn into in the prop hunt, besides the loose props.

    python disguises.py && node pack.mjs disguises    -> ../public/world/disguises.glb

Each stands on the ground at the origin and is about as wide as a crate.
"""
import random

from kit import blobs, bmesh, box, cyl, dome, encode, export, made, mat4, math, prop, put, ring, rod  # noqa: F401

random.seed(4)


def lump(color, x, y, z, r, a, flat=(1, 1, 1), rough=.12, fine=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=r)
    for v in bm.verts:
        v.co *= random.uniform(1 - rough, 1 + rough)
    bm.transform(mat4((x, y, z), scale=flat))
    put(bm, color, a)


def lathe(color, prof, a, seg=14):
    for p, q in zip(prof, prof[1:]):
        cyl(color, 0, 0, p[1], p[0], q[1] - p[1], q[0], seg, to=a, caps=False)


# ── the town ──
def pot(a, g):
    lathe("terra", ((.01, 0), (.34, .01), (.47, .62)), a)
    cyl("coral", 0, 0, .58, .53, .16, seg=14, to=a)
    blobs("leaf", 0, 0, 1.0, .5, 6, to=a)
    for k in range(9):
        t = k * 2.4
        dome(("pink", "rose", "yellow")[k % 3], math.cos(t) * .42, math.sin(t) * .42, 1.05 + (k % 4) * .12, .11, half=False, seg=6, to=a)


def cactus(a, g):
    lathe("terra", ((.01, 0), (.3, .01), (.4, .42)), a)
    cyl("coral", 0, 0, .38, .45, .12, seg=14, to=a)
    cyl("cactus", 0, 0, .45, .24, .85, .22, 9, to=a)
    dome("cactus", 0, 0, 1.3, .22, seg=9, to=a)
    for s, z in ((1, .85), (-1, .68)):
        rod("cactus", (0, 0, z), (s * .42, 0, z + .04), .11, 7, None, a)
        rod("cactus", (s * .42, 0, z - .03), (s * .42, 0, z + .4), .11, 7, None, a)
        dome("cactus", s * .42, 0, z + .4, .11, seg=7, to=a)
    dome("rose", 0, 0, 1.52, .1, half=False, seg=6, to=a)


def basket(a, g):
    lathe("straw", ((.01, 0), (.4, .01), (.52, .46)), a)
    for z, r in ((.12, .44), (.3, .49), (.46, .53)):
        ring("wood", 0, 0, z, r, .035, None, (0, 0, 0), a)
    for k in range(10):
        t, r = k * 2.4, (0 if k == 0 else .16 + .19 * (k % 2))
        dome("orange", math.cos(t) * r, math.sin(t) * r, .62 - r * .35 + (.12 if k == 0 else 0), .17, half=False, seg=8, to=a)


def stool(a, g):
    cyl("blue", 0, 0, .78, .46, .1, seg=16, to=a)
    for k in range(4):
        t = k * math.pi / 2 + .78
        rod("wood", (math.cos(t) * .28, math.sin(t) * .28, .8), (math.cos(t) * .42, math.sin(t) * .42, 0), .05, 6, None, a)
    ring("wood", 0, 0, .34, .36, .03, None, (0, 0, 0), a)


# ── the moon ──
def crystal(a, g):
    for k in range(6):
        t, lean = k * 1.26, 0 if k == 0 else 26
        h, r, d = (1.55, .27, 0) if k == 0 else (.7 + .12 * (k % 3), .16, .2)
        b = mat4((d * math.cos(t), d * math.sin(t), 0), (0, lean, math.degrees(t)))
        cyl("neon", 0, 0, 0, r * .8, h * .72, r, 6, b, to=g if k % 2 == 0 else a)
        cyl("neon", 0, 0, h * .72, r, h * .28, .01, 6, b, to=g if k % 2 == 0 else a)


def rock(a, g):
    lump("moon2", 0, 0, .42, .62, a, (1, .92, .75))
    lump("crag", .45, .25, .18, .26, a, fine=1)


def tank(a, g):
    cyl("hull", 0, 0, .22, .42, .85, seg=16, to=a)
    dome("hull", 0, 0, 1.07, .42, squash=.6, to=a)
    cyl("hull2", 0, 0, .1, .36, .14, seg=16, to=a)
    ring("amber", 0, 0, .5, .43, .04, None, (0, 0, 0), a)
    cyl("metal", 0, 0, 1.28, .08, .14, seg=8, to=a)
    ring("red", 0, 0, 1.44, .13, .03, None, (0, 0, 0), a)
    for k in range(3):
        t = k * 2.09
        box("metal", math.cos(t) * .34, math.sin(t) * .34, 0, .12, .12, .2, bottom=True, to=a)


def antenna(a, g):
    for k in range(3):
        t = k * 2.09
        rod("metal", (0, 0, .7), (math.cos(t) * .45, math.sin(t) * .45, 0), .04, 6, None, a)
    b = mat4((0, 0, .75), (0, 42, 0))
    for p, q in zip(((.05, 0), (.34, .08), (.56, .26)), ((.34, .08), (.56, .26))):
        cyl("hull", 0, 0, p[1], p[0], q[1] - p[1], q[0], 16, b, to=a, caps=False)
    rod("metal", (0, 0, 0), (0, 0, .5), .025, 5, b, a)
    cyl("amber", 0, 0, .48, .06, .08, seg=8, base=b, to=a)


# ── the desk ──
def duck(a, g):
    lump("duck", 0, 0, .42, .5, a, (1.1, .85, .8), 0, 3)
    lump("duck", .3, 0, 1.0, .34, a, (1, 1, 1), 0, 3)
    cyl("orange", .56, 0, .94, .13, .24, .05, 8, rot=(0, 90, 0), to=a)
    lump("duck", -.5, 0, .62, .17, a, (1.2, .8, .8), 0, 2)
    for s in (-1, 1):
        dome("black", .57, s * .15, 1.08, .055, half=False, seg=8, to=a)
        lump("duck", -.08, s * .4, .5, .26, a, (1.2, .4, .7), 0, 2)


def mug(a, g):
    lathe("red", ((.01, 0), (.44, .01), (.48, 1.0)), a, 18)
    cyl("paper", 0, 0, .96, .49, .07, seg=18, to=a)
    cyl("coffee", 0, 0, 1.0, .42, .04, seg=18, to=a)
    ring("red", .5, 0, .52, .26, .07, None, (90, 0, 0), a)


def battery(a, g):
    cyl("black", 0, 0, 0, .36, 1.05, seg=16, to=a)
    cyl("amber", 0, 0, 1.05, .36, .34, seg=16, to=a)
    cyl("alu", 0, 0, 1.39, .13, .1, seg=10, to=a)


def paper(a, g):
    lump("paper", 0, 0, .5, .55, a, rough=.17)


# ── under the sea ──
def amphora(a, g):
    lathe("terra", ((.05, 0), (.16, .1), (.36, .46), (.43, .8), (.35, 1.05), (.14, 1.24), (.12, 1.42), (.2, 1.48)), a)
    for z in (.68, .78):
        ring("marble", 0, 0, z, .42, .02, None, (0, 0, 0), a)
    for t in (-1, 1):
        rod("terra", (t * .12, 0, 1.38), (t * .35, 0, 1.3), .045, 6, None, a)
        rod("terra", (t * .35, 0, 1.32), (t * .34, 0, 1.0), .045, 6, None, a)


def coral(a, g):
    lump("rock", 0, 0, .1, .42, a, (1, 1, .5))
    for k in range(7):
        t, r, h = k * .9, .1 + .05 * (k % 3), .6 + .13 * (k % 4)
        p, q = (math.cos(t) * r, math.sin(t) * r, .1), (math.cos(t) * .42, math.sin(t) * .42, h)
        rod("coral", p, q, .08, 6, None, a)
        rod("coral", q, (q[0] * 1.05, q[1] * 1.05, h + .4), .07, 6, None, a)
        dome("rose", q[0] * 1.05, q[1] * 1.05, h + .4, .09, half=False, seg=6, to=a)


def stone(a, g):
    lump("marble2", 0, 0, .4, .6, a, (1.1, .9, .75))
    for k in range(5):
        lump("algae", math.cos(k * 1.3) * .35, math.sin(k * 1.3) * .3, .66, .16, a, (1, 1, .5), .15, 1)


def chest(a, g):
    box("wreck", 0, 0, 0, 1.15, .75, .55, bottom=True, to=a)
    cyl("wreck2", -.575, 0, .55, .375, 1.15, seg=14, rot=(0, 90, 0), to=a)
    for x in (-.45, 0, .45):
        box("bronze", x, 0, 0, .1, .79, .56, bottom=True, to=a)
        cyl("bronze", x - .05, 0, .55, .395, .1, seg=14, rot=(0, 90, 0), to=a)
    box("yellow", 0, -.42, .4, .2, .08, .22, bottom=True, to=a)


for name, build in dict(Pot=pot, Cactus=cactus, Basket=basket, Stool=stool, Crystal=crystal, Rock=rock, Tank=tank, Antenna=antenna,
                        Duck=duck, Mug=mug, Battery=battery, Paper=paper, Amphora=amphora, Coral=coral, Stone=stone, Chest=chest).items():
    prop(name, build)
for o in made:
    encode(o)
export(made, "disguises.glb")
