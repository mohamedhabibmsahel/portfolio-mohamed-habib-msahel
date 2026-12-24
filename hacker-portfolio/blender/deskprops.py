"""What moves on the desk map: the mouse, a paper plane, sugar cubes and erasers.

    python deskprops.py    -> ../public/world/desk-props.glb

The keys are drawn by src/world/desk.ts, because each has its own width and
letter. The mouse points to -Y here, away from its cable. Run pack.mjs afterwards.
"""
from kit import bmesh, box, cyl, dome, encode, export, made, mat4, math, prop, put, ring  # noqa: F401


def shell(color, x0, x1, y0, y1, to, lift=0.0, n=12, m=26):
    """Part of the mouse's back, between two sides and from end to end."""
    def top(u, v):  # u across -1..1, v from the front 0 to the back 1
        long = 2.35 + 2.35 * math.sin(math.pi * min(1, v * 1.02) ** .85) ** 1.1 - 1.35 * max(0, v - .8) * 4 * (v - .8) * 5
        return max(.5, long * (1 - .34 * abs(u) ** 3.2)) + lift
    bm = bmesh.new()
    def at(i, j):
        u, v = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m
        w = 4.7 + .55 * math.sin(v * math.pi)
        end = 1 - .16 * abs(2 * v - 1) ** 5
        y = (v - .5) * 16 * (1 - .10 * abs(u) ** 2.6)
        return (u * w * end, y, top(u, v))
    g = [[bm.verts.new(at(i, j)) for j in range(m + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(m):
            bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    edge = [g[i][0] for i in range(n + 1)] + [g[n][j] for j in range(1, m + 1)] + [g[i][m] for i in range(n - 1, -1, -1)] + [g[0][j] for j in range(m - 1, 0, -1)]
    low = [bm.verts.new((v.co.x * .97, v.co.y * .985, .25)) for v in edge]
    for k in range(len(edge)):
        bm.faces.new((edge[k], low[k], low[(k + 1) % len(edge)], edge[(k + 1) % len(edge)]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    put(bm, color, to)


def mouse(a, g):
    shell("hull", -1, 1, .47, 1, a)
    box("neon", 0, .3, .1, 9.4, 15.2, .16, bevel=.05, to=g)
    dome("magenta", 0, 4.4, 4.25, .9, None, .5, 16, False, g)


def button(s):
    def build(a, g):
        shell("hull", *((-1, -.09) if s < 0 else (.09, 1)), 0, .46, a, 0, 6, 12)
    return build


def wheel(a, g):
    cyl("dark", -.42, 0, 0, 1.15, .84, seg=20, rot=(0, 90, 0), to=a)
    for x in (-.3, .3):
        ring("neon", x, 0, 0, 1.13, .07, rot=(0, 90, 0), to=g)


def plane(s):
    def build(a, g):
        bm = bmesh.new()
        v = [bm.verts.new(p) for p in ((1.5, 0, 0), (-1.1, 0, .08), (-1.1, s * 1.15, .22))]
        bm.faces.new(v)
        put(bm, "paper", a)
    return build


def keel(a, g):
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((1.5, 0, 0), (-1.1, 0, .08), (-1.1, 0, -.6))]
    bm.faces.new(v)
    put(bm, "cream", a)


def dice(a, g):
    box("paper", 0, 0, -.5, 1, 1, 1, bevel=.09, bottom=True, to=a)
    spots = {(0, 0, 1): 1, (0, -1, 0): 2, (1, 0, 0): 3, (-1, 0, 0): 4, (0, 1, 0): 5, (0, 0, -1): 6}
    pat = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)],
           5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
    for n, k in spots.items():
        for u, v in pat[k]:
            u, v = u * .25, v * .25
            p = (u, v, n[2] * .5) if n[2] else (u, n[1] * .5, v) if n[1] else (n[0] * .5, u, v)
            dome("red" if k == 1 else "ink", *p, .1, half=False, seg=8, to=a)


def eraser(a, g):
    box("rose", .55, 0, -.4, .9, .9, .8, bevel=.12, bottom=True, to=a)
    box("blue", -.35, 0, -.42, 1.3, .96, .84, bevel=.03, bottom=True, to=a)
    box("paper", -.35, 0, -.43, .3, .98, .86, bottom=True, to=a)


body = prop("Mouse", mouse)
prop("ButtonL", button(-1), body)
prop("ButtonR", button(1), body)
prop("Wheel", wheel, body, (0, -4.6, 3.3))
body = prop("Plane", keel)
prop("WingL", plane(1), body)
prop("WingR", plane(-1), body)
prop("Dice", dice)
prop("Eraser", eraser)
for o in made:
    encode(o)
export(made, "desk-props.glb")
