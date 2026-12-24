"""Builds the third map: a giant desk, with him the size of a chess piece.

    python desk.py    -> ../public/world/desk.glb, desk-day.webp, desk-lamps.webp
                         and ../src/world/desk.json

The rules are different here. The keyboard's keys go down under him and type,
the mouse carries him and moves the pointer, and the monitor shows what he
opens; those three are brought to life in src/world/desk.ts, so this script
only leaves room for them and writes down where they are. Every project is an
object on the desk with a place to land. See bake.py for the options.
"""
from bake import bake
from kit import *  # noqa: F403
from kit import C, Matrix, arg, Vector, block, bmesh, boxes, math, places, random  # noqa: F401

HX, HY = 76, 52  # half the desk
lamps = []


def spot(id, x, y, w, d, h, icon=True, rz=0):
    """The mast, landing and picture board on top of a thing."""
    b = mat4((x, y, 0), (0, 0, rz))
    lw, ld = (w, d) if rz in (0, 180) else (d, w)
    places.append(landing(id, b, x, y, w, d, lw, ld, h, rz, icon))
    return b


def label(s, color, x, y, z, size, rz=0, width=None, to=None, depth=.03):
    """Flat text on an upright face at (x, y), facing the way `rz` turns -Y."""
    text(s, color, 0, 0, z, size, mat4((x, y, 0), (0, 0, rz)), depth, to, width)


def flat(s, color, x, y, z, size, rz=0, width=None, to=None):
    """Text lying on its back, read from -Y."""
    text(s, color, 0, 0, 0, size, mat4((x, y, z), (0, 0, rz)) @ mat4((0, 0, 0), (-90, 0, 0)), .02, to, width)


def tube(color, pts, r, seg=8, to=None):
    """A cable through the points, smoothed."""
    P = [Vector(p) for p in pts]
    path = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for k in range(8):
            t = k / 8
            path.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(P[-1])
    for p, q in zip(path, path[1:]):
        rod(color, p, q + (q - p) * .06, r, seg, to=to or detail)


# ---------------------------------------------------------------- the desk
box("oak", 0, 0, -3, HX * 2, HY * 2, 3, bevel=.35, bottom=True, to=solid)
for s in (-1, 1):
    for t in (-1, 1):
        box("oak", s * (HX - 7), t * (HY - 7), -46, 6, 6, 43, to=solid)

# ---------------------------------------------------------------- keyboard: 15 keys wide, 5 rows
U, KX, KY = 4.2, -8.0, -11.0  # pitch, and the middle of the keys
KW, KD = 15 * U, 5 * U
box("black", KX, KY, .1, KW + 2, KD + 2, .72, bevel=.3, to=solid, bottom=True)
box("ink", KX, KY, 0, KW + 1, KD + 1, .2)
block([(KX + s * (KW / 2 + 1), KY + t * (KD / 2 + 1), z) for s in (-1, 1) for t in (-1, 1) for z in (0, .82)])
box("felt", KX, KY - KD / 2 - 3.2, 0, KW + 2, 4.0, .55, bevel=.25, to=solid)  # wrist rest, and the step up
block([(KX + s * (KW / 2 + 1), KY - KD / 2 - 3.2 + t * 2, z) for s in (-1, 1) for t in (-1, 1) for z in (0, .55)])
for t in (-1, 1):
    box("neon" if t < 0 else "magenta", KX, KY + t * (KD / 2 + 1.02), .3, KW, .06, .14, to=light)
rows = [
    [("Esc", "Escape", 1)] + [(c, "Digit" + c, 1) for c in "1234567890"] + [("-", "Minus", 1), ("=", "Equal", 1), ("Back", "Backspace", 2)],
    [("Tab", "Tab", 1.5)] + [(c, "Key" + c, 1) for c in "QWERTYUIOP"] + [("[", "BracketLeft", 1), ("]", "BracketRight", 1), ("\\", "Backslash", 1.5)],
    [("Caps", "CapsLock", 1.75)] + [(c, "Key" + c, 1) for c in "ASDFGHJKL"] + [(";", "Semicolon", 1), ("'", "Quote", 1), ("Enter", "Enter", 2.25)],
    [("Shift", "ShiftLeft", 2.25)] + [(c, "Key" + c, 1) for c in "ZXCVBNM"] + [(",", "Comma", 1), (".", "Period", 1), ("/", "Slash", 1), ("Shift", "ShiftRight", 2.75)],
    [("Ctrl", "ControlLeft", 1.25), ("Fn", "Fn", 1.25), ("Alt", "AltLeft", 1.25), ("", "Space", 6.25), ("Alt", "AltRight", 1.25), ("Fn", "FnRight", 1.25), ("Menu", "ContextMenu", 1.25), ("Ctrl", "ControlRight", 1.25)],
]
keys = []
for j, row in enumerate(rows):
    u = 0
    for name, code, w in row:
        keys.append([name, code, round(KX - KW / 2 + (u + w / 2) * U, 2), round(-(KY + KD / 2 - (j + .5) * U), 2), round(w * U - .34, 2), round(U - .34, 2)])
        u += w

# ---------------------------------------------------------------- mouse mat
MX, MY, MW, MD = 47.0, -9.0, 36.0, 33.0
box("felt", MX, MY, 0, MW, MD, .22, bevel=.08, to=solid)
block([(MX + s * MW / 2, MY + t * MD / 2, z) for s in (-1, 1) for t in (-1, 1) for z in (0, .22)])
for s in (-1, 1):  # stitched edge
    box("neon", MX + s * (MW / 2 - .35), MY, .22, .14, MD - .7, .02, to=light)
    box("neon", MX, MY + s * (MD / 2 - .35), .22, MW - .7, .14, .02, to=light)

# ---------------------------------------------------------------- monitor
SX, SY, SW, SH, SZ = 0.0, 32.0, 66.0, 37.1, 7.0  # screen: middle, width, height, bottom edge
box("black", SX, SY + 1.2, SZ - 1.2, SW + 2.4, 3.6, SH + 2.6, bevel=.35, bottom=True, to=solid, hit=True)
box("alu", SX, SY + 3.4, SZ + 8, 30, 1.6, 20, bevel=.5, bottom=True, to=solid)
box("alu", SX, SY + 5, 0, 8, 1.8, 24, bevel=.4, to=solid, hit=True)
box("alu", SX, SY + 1, 0, 30, 16, .55, bevel=.25, to=solid)
block([(SX + s * 15, SY + 1 + t * 8, z) for s in (-1, 1) for t in (-1, 1) for z in (0, .55)])
box("screen", SX, SY - .62, SZ, SW, .06, SH, bottom=True, to=light)
dome("lime", SX + SW / 2 - 1, SY - .62, SZ - .6, .16, half=False, seg=8, to=light)
TOP = SZ - 1.2 + SH + 2.6
b = mat4((SX, SY + 1.2, 0))
p = landing("contact", b, SX, SY + 1.2, SW, 3.6, 24, 4.4, TOP, 0, False)
places.append(p)
box("black", SX + 6, SY + .9, TOP, 5.4, 2.0, .5, bevel=.15, hit=True)  # webcam
box("black", SX + 6, SY + .3, TOP + .4, 4.6, 1.6, 1.5, bevel=.4, bottom=True, hit=True)
cyl("glass", SX + 6, SY - .5, TOP + 1.15, .5, .12, seg=18, rot=(90, 0, 0))
dome("lime", SX + 7.5, SY - .52, TOP + 1.15, .13, half=False, seg=8, to=light)

# ---------------------------------------------------------------- the ten places
# home: two notebooks and a pencil
box("terra", 34, -40, 0, 17, 14, 1.7, 3, bevel=.18, to=solid)
box("paper", 34.15, -40, .2, 16.8, 13.7, 1.25, 3)
box("blue", 34, -40, 1.7, 15, 12, 1.5, 0, bevel=.18, to=solid)
box("paper", 34.12, -40, 1.9, 14.86, 11.8, 1.08)
block([(26.5, -46, 0), (41.5, -34, 3.2)])
slab(None, 34, -40, 16.6, 13.6, 0, 1.7)
for k in range(13):  # spiral
    ring("alu", 26.6, -45 + k * .83, 2.5, .62, .07, rot=(90, 0, 0))
b = spot("home", 34, -40, 15, 12, 3.2, False, 0)
flat("NOTES", "paper", 35, -44.6, 3.22, 1.3)
rod("yellow", (30, -36.4, 3.5), (39, -37.2, 3.5), .3, 6)
cyl("cream", 39, -37.2, 3.5, .3, .9, .06, 6, rot=(0, 90, -5))
rod("rose", (29.2, -36.33, 3.5), (30, -36.4, 3.5), .3, 6)
wide(mat4((34.5, -36.8, 0), (0, 0, -5)), 0, 0, 10, .6, 3.2, 3.8)

# librairie: a pile of books
z = 0
for c, w, d, h, rz in (("navy", 17, 13.4, 2.4, 2), ("coral", 16, 12.6, 2.0, -3), ("teal", 15.4, 12.4, 1.9, 1), ("yellow", 15, 12, 1.9, 0)):
    m = mat4((-57, -37, z), (0, 0, rz))
    box(c, 0, 0, 0, w, d, .28, base=m, bevel=.06, bottom=True, to=solid)
    box(c, 0, 0, h - .28, w, d, .28, base=m, bevel=.06, bottom=True, to=solid)
    box(c, 0, d / 2 - .15, 0, w, .3, h, base=m)
    box("paper", 0, -.25, .26, w - .8, d - .6, h - .5, base=m)
    slab(m, 0, 0, w - .4, d - .4, 0, h)
    z += h
label("LIBRAIRIE", "navy", -57, -31 + .02, 7.35, 1.5, 180, 11)
label("LE BOSPHORE", "paper", -57.1, -30.72, 5.35, 1.3, 180, 11)
label("ROMANS", "paper", -57, -30.55, 3.3, 1.4, 180, 11)
b = spot("librairie-le-bosphore", -57, -37, 15, 12, z, True, 180)

# statistics: blocks of sticky notes that make a bar chart
for i, (c, h) in enumerate((("teal", 3.4), ("yellow", 5.6), ("coral", 7.8))):
    box(c, -51.4, -14.2 + i * 5.0, 0, 5, 4.7, h, bevel=.05, to=solid, hit=True)
    for k in range(int(h / .55)):
        box("ink", -48.88, -14.2 + i * 5.0, .3 + k * .55, .03, 4.5, .03)
box("rose", -62, -9, 0, 13, 13, 9.4, bevel=.05, to=solid, hit=True)
for k in range(16):  # the edges of the sheets
    box("pink", -62, -9, .5 + k * .56, 13.05, 13.05, .035)
label("STATISTICS", "paper", -62 + 6.55, -9, 7.0, 1.6, 90, 11)
for i, h in enumerate((1.2, 2.2, 1.8, 3.2, 4.2)):
    box("paper", -55.42, -13 + i * 2, 1.2, .06, 1.3, h)
b = spot("bosphore-statistics", -62, -9, 13, 13, 9.4, True, 90)

# dispatching: a parcel, with a tape dispenser of a day's work beside it
box("kraft", -58, 17, 0, 17, 14, 8.6, bevel=.08, to=solid, hit=True)
box("tape", -58, 17, 8.58, 17.06, 2.4, .05)
for s in (-1, 1):
    box("tape", -58 + s * 8.52, 17, 5.6, .05, 2.4, 3)
box("paper", -49.46, 13.6, 3.0, .05, 5, 3.6)
label("BOSPHORE", "ink", -49.42, 13.6, 5.4, .8, 90, 4.4)
label("DISPATCHING", "ink", -49.42, 13.6, 4.5, .8, 90, 4.4)
for k in range(14):
    box("ink", -49.42, 11.6 + k * .3, 3.3, .04, random.choice((.08, .14, .2)), .9)
for k, a in enumerate((-1, 1)):  # this way up
    rod("ink", (-49.46, 20 + a, 3.4), (-49.46, 20 + a, 6.2), .14, 4)
    cyl("ink", -49.5, 20 + a, 6.0, .55, .9, .02, 3, rot=(0, 0, 90))
b = spot("bosphore-dispatching", -58, 17, 17, 14, 8.6, True, 90)
car("truck", "yellow", mat4((-43.5, 24, 0), (0, 0, -35), (1.5, 1.5, 1.5)))
wide(mat4((-43.5, 24, 0), (0, 0, -35)), 0, 0, 7.4, 3.2, 0, 4.4)

# RH: a flip clock, for the hours people work
box("plum", 63, 24, 0, 17, 10, 10, bevel=.6, to=solid, hit=True)
box("black", 63, 18.96, 1.6, 14.6, .12, 6.8, bevel=.2, bottom=True)
for s in (-1, 1):
    box("ink", 63 + s * 3.5, 18.86, 2.2, 6.0, .12, 5.6, bevel=.3, bottom=True)
label("08", "lit", 59.5, 18.78, 3.5, 4.2, 0, 5.2, light)
label("30", "lit", 66.5, 18.78, 3.5, 4.2, 0, 5.2, light)
for z in (3.9, 5.7):
    dome("lit", 63, 18.8, z, .26, half=False, seg=8, to=light)
label("BOSPHORE RH", "paper", 63, 18.96, .55, .95, 0, 9)
b = spot("le-bosphore-rh", 63, 24, 17, 10, 10, True, 0)

# visites: a block of maps with a pin the size of a tree
box("paper", 4, -42, 0, 14, 12, 5.6, bevel=.12, to=solid, hit=True)
for c, pts in (("sky", ((-6, 1), (-2, 2.4), (1, .6), (6, 2))), ("red", ((-6, -3.4), (-2.6, -1.6), (2.4, -3.4), (6, -1))), ("green", ((-3, -5), (-2, 0), (-3.6, 5)))):
    for p, q in zip(pts, pts[1:]):
        rod(c, (4 + p[0], -42 + p[1], 5.61), (4 + q[0], -42 + q[1], 5.61), .16, 4)
label("VISITES", "blue", 4, -35.98, 2.0, 2.0, 180, 10)
cyl("red", 8.6, -46, 9.2, .16, 0.1, seg=8)
cyl("red", 8.6, -46, 5.6, .06, 3.4, 1.1, 16)
dome("red", 8.6, -46, 9.9, 1.5, half=False, seg=18)
cyl("paper", 8.6, -44.7, 9.9, .62, .3, seg=14, rot=(90, 0, 0))
pillar(8.6, -46, .4, 5.6, 9)
pillar(8.6, -46, 1.4, 8.6, 11.3)
b = spot("visites-equipe", 4, -42, 14, 12, 5.6, True, 180)

# inventory: a carton with a barcode, and the scanner that reads it
box("navy", 64, -40, 0, 15, 13, 7.4, bevel=.2, to=solid, hit=True)
box("paper", 64, -33.47, 1.2, 11, .05, 5)
x = -5
while x < 4.6:
    w = random.choice((.16, .3, .5))
    box("ink", 64 + x + w / 2, -33.43, 2.4, w, .04, 3.4)
    x += w + random.choice((.18, .3))
label("0427 1986 0520", "ink", 64, -33.42, 1.5, .8, 180, 9)
b = spot("zebra-inventory-scanner", 64, -40, 15, 13, 7.4, True, 180)
m = mat4((52, -31.5, 0), (0, 0, 60))
box("dark", 0, 0, 0, 2.2, 2.6, 3.6, base=m, bevel=.3, to=solid)
box("yellow", 0, -.8, 3.4, 2.6, 5.6, 1.8, base=m, bevel=.4, bottom=True, to=solid)
box("glow", 0, -3.62, 3.9, 1.9, .06, .8, base=m, to=light, bottom=True)
wide(m, 0, 0, 2.2, 2.6, 0, 3.4)
wide(m, 0, -.8, 2.6, 5.6, 3.4, 5.2)

# pos + finance: a receipt printer and its receipt
box("green", -26, -41, 0, 14, 13, 7.6, bevel=.5, to=solid, hit=True)
box("dark", -26, -34.46, 4.4, 10, .1, .5, bottom=True)
bm = bmesh.new()
n = 26
v = [[bm.verts.new((-26 + s * 4.4, -34.42 + 1.9 * math.sin(t * 2.0) + t * .95, 4.65 - 4.5 * min(1, t * .72) ** 1.3)) for s in (-1, 1)] for t in (3.4 * i / n for i in range(n + 1))]
for i in range(n):
    bm.faces.new((v[i][0], v[i][1], v[i + 1][1], v[i + 1][0]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.05)
put(bm, "paper", detail)
label("POS + FINANCE", "paper", -26, -34.46, 5.8, 1.2, 180, 10)
for k in range(3):
    dome("lime" if k else "glow", -31 + k * 1.0, -34.46, 1.2, .24, half=False, seg=8, to=light)
b = spot("pos-finance-backend", -26, -41, 14, 13, 7.6, True, 180)

# about: a mug of coffee with a waffle on top, because that is how it all gets made
cx, cy = 42.5, 21
cyl("paper", cx, cy, 0, 6.2, 9, 6.6, 40, to=solid)
cyl("coffee", cx, cy, 8.9, 6.2, .1, seg=32)
cyl("cookie", cx, cy, 9.0, 7.0, .7, seg=40, to=solid)
for k in range(-6, 7):  # waffle
    L = 2 * math.sqrt(max(0, 6.7 ** 2 - (k * 1.05) ** 2))
    box("kraft", cx + k * 1.05, cy, 9.68, .16, L, .09)
    box("kraft", cx, cy + k * 1.05, 9.68, L, .16, .09)
ring("paper", cx + 7.4, cy - 1, 4.8, 2.7, .75, rot=(90, 0, -8), to=solid)
for k, c in enumerate("FLUTTER"):  # letter by letter, round the mug
    a = -90 + (k - 3) * 12
    label(c, "red" if k % 2 else "blue", cx + 6.36 * math.cos(math.radians(a)), cy + 6.36 * math.sin(math.radians(a)), 3.6, 1.9, a + 90)
pillar(cx, cy, 6.6, 0, 9.05)
pillar(cx, cy, 7.0, 9.0, 9.75)
slab(None, cx + 8.4, cy - 1.2, 3.4, 1.4, 1.4, 8.2)
b = spot("about", cx, cy, 9, 9, 9.75, False, 0)

# ---------------------------------------------------------------- other things on the desk
# the lamp: a heavy foot, two arms and a wide shade over the keyboard
LX, LY = -38, 43
cyl("black", LX, LY, 0, 6.5, 1.0, 6.2, 36, to=solid)
pillar(LX, LY, 6.4, 0, 1.0)
A, B, E = Vector((LX, LY, 1)), Vector((LX - 9, LY - 2, 35)), Vector((-31, 17, 52))
for p, q in ((A, B), (B, E)):
    side = (q - p).cross(Vector((0, 0, 1))).normalized() * .7
    for s in (-1, 1):
        rod("alu", p + side * s, q + side * s, .3, 8)
for p in (A, B, E):
    dome("amber", p.x, p.y, p.z, 1.1, half=False, seg=12)
pillar(LX - 1, LY, 1.6, 1, 12)
m = mat4(E, (14, -10, 0))
cyl("amber", 0, 0, -5.6, 8.6, 5.4, 2.6, 36, m, to=solid, caps=False)
cyl("lit", 0, 0, -4.4, 5.0, .4, 4.4, 28, m, to=light)
lamps.append(three(E.x + 1, E.y - 1.4, E.z - 5))

# a speaker beside the screen
x, y = 40, 39
box("black", x, y, 0, 10, 9, 17, bevel=.5, to=solid, hit=True)
for z, r in ((5.4, 3.4), (12.6, 2.0)):
    cyl("ink", x, y - 4.5, z, r, .3, seg=28, rot=(90, 0, 0))
    ring("alu", x, y - 4.75, z, r, .18)
    dome("panel", x, y - 4.7, z, r * .4, half=False, seg=14)

# a pot with a succulent
cyl("terra", 66, 42, 0, 5, 8, 6.4, 28, to=solid)
cyl("terra", 66, 42, 7.4, 6.8, 1.4, 6.9, 28, to=solid)
cyl("coffee", 66, 42, 8.6, 6.2, .15, seg=24)
pillar(66, 42, 6.6, 0, 8.8)
for ringi, (n, r, ln, up) in enumerate(((9, 3.8, 5.2, 28), (8, 2.6, 4.6, 48), (6, 1.4, 3.8, 66), (3, .5, 3.0, 80))):
    for k in range(n):
        a = 360 * k / n + ringi * 21
        t = mat4((66, 42, 8.8), (0, 0, a)) @ mat4((r * .5, 0, 0), (0, 90 - up, 0))
        cyl(("leaf", "green", "cactus", "lime")[ringi], 0, 0, 0, .5, ln * .5, 1.05, 6, t)
        cyl(("leaf", "green", "cactus", "lime")[ringi], 0, 0, ln * .5, 1.05, ln * .5, .05, 6, t)
pillar(66, 42, 3.4, 8.8, 13)

# the duck every programmer explains the bug to
dx, dy = 29, 11.5
dome("duck", dx, dy, 1.5, 2.6, None, .8, 20, False, solid)
dome("duck", dx - .7, dy - .8, 4.4, 1.75, None, 1, 18, False, solid)
cyl("orange", dx - 1.35, dy - 2.1, 4.1, .7, 1.1, .25, 10, rot=(90, 0, -38))
for s in (-1, 1):
    a = math.radians(-128 + s * 32)
    dome("black", dx - .7 + 1.62 * math.cos(a), dy - .8 + 1.62 * math.sin(a), 4.9, .27, half=False, seg=8)
cyl("duck", dx + 1.8, dy + 1.7, 2.2, .9, 1.9, .1, 10, rot=(-35, 25, 0))
pillar(dx, dy, 2.5, 0, 3.3)
pillar(dx - .7, dy - .8, 1.6, 3.2, 6.1)

# a ruler from the books to the sticky notes, and pencils to walk along
for k in range(11):  # short steps, so that it can be walked
    y0 = -31.8 + k * 1.52
    zz = 8.2 + (k + 1) * 1.2 / 11
    box("tape", -66.4, y0 + .7, zz - .16, 3.2, 1.53, .16, bottom=True)
    slab(None, -66.4, y0 + .7, 3.2, 1.54, zz - .16, zz)
    box("ink", -67.6, y0 + .3, zz, .7, .05, .01)
    box("ink", -67.4, y0 + 1.0, zz, 1.1, .05, .01)
for x, y, a, c, ln in ((-22, 9.5, 8, "red", 26), (-26, 13.0, 3, "teal", 22)):
    m = mat4((x, y, .62), (0, 0, a))
    cyl(c, -ln / 2, 0, 0, .62, ln, seg=6, base=m, rot=(0, 90, 0))
    cyl("cream", ln / 2, 0, 0, .62, 2, .16, 6, m, (0, 90, 0))
    cyl("ink", ln / 2 + 1.6, 0, 0, .2, .7, .02, 6, m, (0, 90, 0))
    cyl("alu", -ln / 2 - 1, 0, 0, .64, 1, seg=12, base=m, rot=(0, 90, 0))
    cyl("rose", -ln / 2 - 2, 0, 0, .6, 1, seg=12, base=m, rot=(0, 90, 0))
    wide(mat4((x, y, 0), (0, 0, a)), 0, 0, ln + 3, 1.1, 0, 1.1)
# building bricks: a staircase up to the parcel
for i, (x, y, w, h, c) in enumerate(((-42, 6.5, 8, 2.6, "red"), (-47.5, 6.5, 6, 5.2, "blue"))):
    box(c, x, y, 0, w, 5.2, h, bevel=.08, to=solid, hit=True)
    for sx in range(int(w / 2.6)):
        for sy in range(2):
            cyl(c, x - w / 2 + 1.4 + sx * 2.6, y - 1.3 + sy * 2.6, h, .8, .42, seg=14)
# paper clips, a coin, and the cables
for x, y, a in ((14, 12, 20), (17, 9.6, -50), (-40, -31, 30), (22, -32, 75), (47, -29.6, 10)):
    m = mat4((x, y, .09), (0, 0, a))
    pts = [(0, 0), (3, 0), (3.5, .5), (3, 1), (-.6, 1), (-1.2, .3), (-.6, -.5), (3.4, -.5)]
    for p, q in zip(pts, pts[1:]):
        rod("alu", (*p, 0), (*q, 0), .1, 6, m)
for k, (x, y) in enumerate(((-16.2, 21), (-15.9, 21.2), (-15.4, 20.6), (12, -31.5))):
    cyl("yellow", x, y, .02 + (k % 3) * .3 if k < 3 else .02, 1.7, .3, seg=26)
pillar(-15.9, 21, 1.5, 0, .95)
tube("black", ((KX, 1, .4), (KX + 2, 6, .3), (4, 16, .3), (2, 38, .3), (4, 50, .3), (4, 54, -3), (4, 54, -14)), .32)
tube("black", ((MX, 8.5, .4), (MX - 3, 11.6, .35), (52.5, 14, .35), (53.5, 30, .35), (52, 48, .35), (52, 54, -3), (52, 54, -14)), .28)
tube("black", ((0, 38, 9), (6, 44, 5), (10, 50, .4), (10, 54, -3), (10, 54, -14)), .35)
# sticky notes under the screen
for x, c, s, a in ((-21, "yellow", "SHIP IT", 6), (20, "rose", "FIX BUG", -5)):
    m = mat4((SX + x, SY - 1.0, SZ - 5.8), (6, 0, 0))
    box(c, 0, 0, 0, 5.2, .06, 5.2, base=m, bottom=True)
    text(s, "ink", 0, -.06, 2.2, 1.0, m, .01, None, 4.2)

tokens = [three(*p) for p in ((KX - KW / 2 + 2.1, KY + KD / 2 - 2.1, 3.1), (KX + 5, KY - KD / 2 + 2, 3.1), (KX + KW / 2 - 4.4, KY + 1, 3.1), (MX - 13, MY + 12, 1.4), (-66.4, -23, 10.2),
                              (-47.5, 6.5, 7), (-6, 21.5, 1.4), (LX, LY, 14), (40, 39, 18.4), (dx, dy, 7.6), (-39, -40, 1.4), (-20, SY + 1.2, TOP + 1.3))]
loose = [["Dice", 18, .5, 34.5, .3], ["Dice", 19.4, .5, 33.6, -.5], ["Dice", 18.8, 1.5, 34.1, .1], ["Dice", -41, .5, 34, .8], ["Dice", -13.6, .5, 41, .3],
         ["Eraser", 25, .5, 28.6, .4], ["Eraser", -42, .5, -1.4, 1.2], ["Eraser", 32, .5, -18, .2], ["Ball", 21.4, .5, 38, 0], ["Ball", -14, .5, 34, 0], ["Ball", 53, .5, 30.6, 0], ["Ball", -34, .5, -21, 0],
         ["Dice", -35, .5, -8, 0], ["Dice", -36.1, .5, -8.2, .4], ["Dice", -35.4, 1.5, -8.1, .2]]
for x, y, h, c in ((KX - 20, KY + KD / 2 + 1.4, .5, 0), (SX + SW / 2 - 1, SY - 1, SZ - .6, 0)):
    lamps.append(three(x, y, h))

bake("desk", ("desk-day", "desk-lamps"), "desk", sky_color=(.80, .70, .66, 1), sky_power=.55, sun_color=(1.0, .80, .58), sun_power=3.4,
     bulbs=[(E + Vector((.9, -1.2, -7.2)), arg("--watts", 110000.0), 2.4)], radius=78, half=[HX, HY], tokens=tokens, loose=loose, cats=[], lamps=lamps, grass=[],
     moving=[[KX - KW / 2 + .17, 0, -(KY + KD / 2) + .17, KX + KW / 2 - .17, 1.75, -(KY - KD / 2) - .17]],
     keys=keys, key=[.82, 1.75, 1.05], mat=[MX, -MY, MW, MD], screen=[SX, SZ + SH / 2, -(SY - .68), SW, SH])
