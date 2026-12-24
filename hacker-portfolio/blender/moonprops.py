"""What moves on the moon map: a rover, a shuttle and a small satellite.

    python moonprops.py    -> ../public/world/moon-props.glb

Crates, balls, letters and tokens come from props.py, as in the town. Vehicles
face +X. Run pack.mjs afterwards.
"""
from kit import Matrix, blobs, box, cyl, dome, encode, export, made, mat4, math, prop, ring, rod  # noqa: F401


def rover(a, g):
    box("hull", 0, 0, .62, 2.9, 1.35, .42, bevel=.14, bottom=True, to=a)
    box("amber", 0, 0, .56, 3.0, 1.45, .1, bevel=.03, bottom=True, to=a)
    box("panel", .75, 0, 1.0, 1.05, 1.2, .62, bevel=.2, bottom=True, to=a)
    box("glass", .98, 0, 1.12, .75, 1.24, .36, bevel=.1, bottom=True, to=a)
    box("hull2", -.75, 0, 1.04, 1.1, 1.1, .34, bevel=.06, bottom=True, to=a)
    for y in (-.28, .28):
        box("solar", -.75, y, 1.39, 1.0, .5, .03, to=a)
    cyl("hull2", -.2, .4, 1.0, .035, 1.1, seg=6, to=a)
    dome("hull", -.2, .4, 2.1, .26, mat4((0, 0, 0)), .5, 12, half=False, to=a)
    dome("glow", -.2, .4, 2.28, .06, half=False, seg=6, to=g)
    for s in (-1, 1):
        for x in (-1.15, 0, 1.15):
            cyl("dark", x, s * .84 + .16, .37, .37, .32, rot=(90, 0, 0), seg=16, to=a)
            cyl("hull2", x, s * .84 + (.18 if s > 0 else -.17), .37, .19, .02, rot=(90, 0, 0), seg=10, to=a)
        rod("panel", (-1.15, s * .72, .42), (1.15, s * .72, .42), .06, 5, to=a)
        dome("neon", 1.5, s * .46, .84, .12, half=False, seg=8, to=g)
        box("glow", -1.5, s * .46, .78, .05, .24, .12, to=g)


def shuttle(a, g):
    for x0, r0, x1, r1, c in ((-2.4, .5, -1.6, .78, "panel"), (-1.6, .8, 1.0, .8, "hull"), (1.0, .8, 2.1, .5, "hull"), (2.1, .5, 2.7, .06, "amber")):
        cyl(c, x0, 0, 1.0, r0, x1 - x0, r1, 18, rot=(0, 90, 0), to=a)
    box("glass", 1.35, 0, 1.42, .8, .72, .3, bevel=.1, bottom=True, rot=(0, 16, 0), to=a)
    for s in (-1, 1):
        box("amber", -1.0, s * 1.35, .78, 1.7, 1.5, .1, bevel=.04, bottom=True, rot=(0, 0, s * -14), to=a)
        cyl("hull2", -2.1, s * 1.75, .85, .24, 1.6, .2, 12, rot=(0, 90, 0), to=a)
        dome("neon", -2.12, s * 1.75, .85, .2, half=False, seg=10, to=g)
        for k in range(3):
            dome("lit", -.9 + k * .75, s * .76, 1.22, .13, half=False, seg=8, to=g)
    box("amber", -1.75, 0, 1.6, 1.0, .1, 1.1, bevel=.03, rot=(0, -20, 0), to=a)
    dome("neon", -2.45, 0, 1.0, .42, half=False, seg=12, to=g)


def satellite(a, g):
    box("hull", 0, 0, -.18, .4, .36, .36, bevel=.06, bottom=True, to=a)
    cyl("amber", .2, 0, 0, .06, .22, .16, 10, rot=(0, 90, 0), to=a)
    rod("hull2", (0, 0, .15), (-.1, 0, .5), .015, 4, to=a)
    dome("glow", -.1, 0, .52, .05, half=False, seg=6, to=g)


def panel(s):
    def build(a, g):
        rod("hull2", (0, 0, 0), (0, s * .3, 0), .02, 4, to=a)
        box("solar", 0, s * .72, -.01, .42, .86, .03, bottom=True, to=a)
        for k in range(4):
            box("hull2", 0, s * (.29 + k * .287), -.014, .44, .02, .04, bottom=True, to=a)
    return build


prop("Rover", rover)
prop("Shuttle", shuttle)
body = prop("Satellite", satellite)
prop("WingL", panel(1), body, (0, .16, 0))
prop("WingR", panel(-1), body, (0, -.16, 0))
for o in made:
    encode(o)
export(made, "moon-props.glb")
