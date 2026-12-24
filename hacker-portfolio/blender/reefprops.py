"""What moves under the sea: a small submarine, a whale, a manta ray and a fish.

    python reefprops.py    -> ../public/world/reef-props.glb

Crates, balls, letters and tokens come from props.py, as in the town.
Everything faces +X. Run pack.mjs afterwards.
"""
from kit import blobs, bmesh, box, cyl, dome, encode, export, made, mat4, math, prop, put, ring, rod  # noqa: F401


def body(a, prof, color, belly=None, squash=1.0, n=16):
    """A round body along x from (x, z, radius) sections, paler underneath."""
    for part in (0, 1):
        bm = bmesh.new()
        rows = [[bm.verts.new((x, r * math.sin(2 * math.pi * i / n) * 1.0, z + r * squash * math.cos(2 * math.pi * i / n))) for i in range(n)] for x, z, r in prof]
        for p, q in zip(rows, rows[1:]):
            for i in range(n):
                low = n * .3 <= i + .5 <= n * .7
                if low == bool(part):
                    bm.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]))
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
        put(bm, (belly or color) if part else color, a)


def flat(a, pts, color, t=.06):
    """A fin: a flat outline with some thickness."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=t)
    put(bm, color, a)


def sub(a, g):
    body(a, ((-1.75, 1.15, .05), (-1.5, 1.15, .42), (-.9, 1.1, .78), (0, 1.1, .92), (.9, 1.1, .8), (1.4, 1.1, .5), (1.6, 1.1, .05)), "yellow", "amber")
    cyl("yellow", -.15, 0, 1.85, .48, .5, .4, 18, to=a)
    cyl("red", -.15, 0, 2.32, .43, .08, .43, 18, to=a)
    rod("dark", (-.35, 0, 2.3), (-.35, 0, 2.85), .05, 6, to=a)
    rod("dark", (-.35, 0, 2.85), (-.1, 0, 2.85), .05, 6, to=a)
    dome("glass", 1.12, 0, 1.18, .56, half=False, seg=16, to=a)
    ring("red", .98, 0, 1.16, .62, .08, rot=(0, 90, 0), to=a)
    for s in (-1, 1):
        for x in (-.75, .15):
            ring("red", x, s * .84, 1.25, .24, .05, rot=(90, 0, 0), to=a)
            dome("lit", x, s * .74, 1.25, .2, half=False, seg=10, to=g)
        flat(a, [(-1.5, s * .3, 1.15), (-.9, s * .6, 1.15), (-1.3, s * 1.2, 1.15), (-1.7, s * 1.2, 1.15)], "red")
        cyl("dark", 0, s * .55, .2, .1, 2.0, .1, 8, mat4((-1.0, 0, 0)), (0, 90, 0), to=a)
        dome("lit", 1.1, s * .5, .62, .13, half=False, seg=8, to=g)
        for x in (-.6, .6):
            rod("dark", (x, s * .4, .6), (x, s * .55, .25), .05, 5, to=a)
    flat(a, [(-1.6, 0, 1.2), (-1.0, 0, 1.75), (-1.35, 0, 2.15), (-1.75, 0, 2.15)], "red")
    ring("dark", -1.82, 0, 1.15, .4, .05, rot=(0, 90, 0), to=a)
    for k in range(4):
        box("amber", -1.82, 0, 1.15, .05, .12, .36, base=mat4((0, 0, 0)) @ mat4((0, 0, 1.15)) @ mat4((0, 0, 0), (k * 90, 0, 0)) @ mat4((0, 0, -1.15)), to=a)


def whale(a, g):
    body(a, ((-5.2, .5, .1), (-4.2, .4, .42), (-2.6, .15, .95), (-.6, 0, 1.45), (1.6, 0, 1.6), (3.4, 0, 1.4), (4.6, -.1, .95), (5.3, -.2, .2)), "navy", "hull", .92, 22)
    for s in (-1, 1):
        flat(a, [(1.6, s * 1.3, -.5), (2.5, s * 1.3, -.6), (1.3, s * 3.3, -1.3), (.5, s * 3.1, -1.3)], "navy", .14)
        flat(a, [(-5.0, 0, .5), (-4.7, s * .5, .55), (-5.5, s * 2.0, .8), (-6.1, s * 1.9, .8), (-5.6, s * .4, .55)], "navy", .12)
        dome("paper", 3.5, s * 1.28, .05, .13, half=False, seg=8, to=a)
        dome("dark", 3.56, s * 1.36, .05, .08, half=False, seg=8, to=a)
    for k in range(5):  # grooves under the chin
        rod("stone", (4.4, (k - 2) * .3, -.95 + abs(k - 2) * .1), (1.2, (k - 2) * .42, -1.42 + abs(k - 2) * .13), .035, 4, to=a)
    flat(a, [(-2.2, 0, .95), (-1.3, 0, 1.2), (-2.4, 0, 1.75)], "navy", .1)


def manta(a, g):
    body(a, ((-.55, 0, .05), (-.3, 0, .2), (.1, 0, .27), (.45, 0, .22), (.62, 0, .06)), "navy", "paper", .55, 12)
    for s in (-1, 1):
        flat(a, [(.55, s * .1, 0), (.6, s * .2, 0), (.85, s * .16, .02), (.82, s * .1, .02)], "navy", .04)
        dome("neon", .42, s * .2, .06, .035, half=False, seg=6, to=g)
    rod("navy", (-.5, 0, 0), (-1.5, 0, .02), .025, 4, to=a)


def wing(s):
    def build(a, g):
        flat(a, [(.45, 0, 0), (.1, s * .95, .02), (-.18, s * 1.15, .02), (-.2, s * .55, 0), (-.4, 0, 0)], "navy", .05)
        flat(a, [(.25, s * .1, .035), (.02, s * .6, .05), (-.15, s * .3, .035)], "teal", .02)
    return build


def fish(a, g):
    body(a, ((-.3, 0, .03), (-.12, 0, .11), (.1, 0, .16), (.27, 0, .11), (.36, 0, .02)), "paper", "paper", 1.25, 8)
    flat(a, [(-.26, 0, 0), (-.52, 0, .19), (-.45, 0, 0), (-.52, 0, -.19)], "paper", .03)
    flat(a, [(-.1, 0, .13), (.12, 0, .19), (-.12, 0, .29)], "paper", .03)
    for s in (-1, 1):
        dome("dark", .24, s * .09, .04, .03, half=False, seg=6, to=a)


prop("Sub", sub)
prop("Whale", whale)
o = prop("Manta", manta)
prop("WingL", wing(1), o, (0, .16, 0))
prop("WingR", wing(-1), o, (0, -.16, 0))
prop("Fish", fish)
for o in made:
    encode(o)
export(made, "reef-props.glb")
