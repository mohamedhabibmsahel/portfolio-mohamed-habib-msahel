"""Builds the mascot who teleports: a chameleon whose colours change each time he does.

    python chameleon.py            -> ../public/world/chameleon.glb
    python chameleon.py --preview p.png   also renders a still

The site recolours the materials called Skin, Skin2 and Glow.
"""
from figure import Vector, ball, box, cyl, export, lathe, material, math, rounded, torus, tube

SKIN = material("Skin", (46, 178, 134), .55)
SKIN2 = material("Skin2", (22, 118, 112), .6)
BELLY = material("Belly", (246, 226, 150), .65)
GLOW = material("Glow", (120, 240, 255), .4, 0, 1.4)
INK = material("Ink", (20, 20, 28), .35)
WHITE = material("White", (255, 255, 255), .3)
SUIT = material("Suit", (52, 38, 96), .7)
TRIM = material("Trim", (238, 178, 62), .35, .3)

# ---------------------------------------------------------------- body
tube("Body", SKIN, [(0, .04, .36), (0, .05, .50), (0, .03, .68), (0, .0, .86), (0, -.02, .98)], [.17, .265, .262, .195, .15], 30)
tube("Body", BELLY, [(0, -.085, .40), (0, -.115, .52), (0, -.105, .68), (0, -.075, .82)], [.10, .185, .180, .10], 26)
for k in range(5):  # a crest of points down his back
    z = .52 + k * .105
    y = .315 - max(0, z - .56) * .32
    tube("Body", SKIN2, [(0, y - .05, z), (0, y + .035, z + .03), (0, y + .085, z + .065)], [.052, .036, .005], 8)
for s in (-1, 1):  # stripes that glow
    for k in range(3):
        z = .52 + k * .13
        r = .268 - max(0, k - 1) * .034
        tube("Body", GLOW, [(s * r * .72, -.13 + k * .015, z - .02), (s * (r + .004), .03, z + .03), (s * r * .74, .215 - k * .02, z + .075)], [.010, .024, .008], 10, .7)
# an open waistcoat's collar and a small clock on a chain, for someone who is never late
torus("Body", SUIT, (0, -.012, .925), .176, .046, rot=(-8, 0, 0), seg=32, n=10)
lathe("Body", TRIM, rounded(.066, .030, .012), (0, -.262, .770), rot=(84, 0, 0), seg=28)
lathe("Body", WHITE, rounded(.052, .008, .003), (0, -.281, .771), rot=(84, 0, 0), seg=26)
box("Body", INK, (0, -.287, .784), (.008, .006, .030), (-6, 0, 0), .001)
box("Body", INK, (.011, -.287, .771), (.024, .006, .008), (-6, 0, 0), .001)
for s in (-1, 1):
    tube("Body", TRIM, [(0, -.262, .838), (s * .05, -.235, .875), (s * .11, -.175, .905)], [.008, .008, .008], 6)

# ---------------------------------------------------------------- head: a casque, a wide smile, and eyes on turrets
tube("Head", SKIN, [(0, .16, 1.24), (0, .06, 1.24), (0, -.10, 1.215), (0, -.25, 1.175), (0, -.375, 1.145)], [.13, .262, .272, .205, .075], 34, .88)
# the casque: a tall, narrow fin that sweeps back
tube("Head", SKIN, [(0, -.20, 1.33), (0, -.04, 1.405), (0, .12, 1.485), (0, .25, 1.575)], [.075, .105, .085, .010], 22, 1.55)
tube("Head", SKIN2, [(0, -.235, 1.385), (0, -.09, 1.515), (0, .08, 1.625), (0, .275, 1.665)], [.020, .034, .036, .008], 12)
tube("Head", GLOW, [(0, -.20, 1.440), (0, -.09, 1.540), (0, .06, 1.645), (0, .20, 1.682)], [.004, .016, .016, .004], 8)
tube("Head", BELLY, [(0, .02, 1.115), (0, -.12, 1.095), (0, -.26, 1.085), (0, -.355, 1.105)], [.15, .205, .155, .055], 26, .55)
for s in (-1, 1):  # the line of the mouth, turned up at the end
    tube("Head", INK, [(0, -.428, 1.112), (s * .075, -.392, 1.106), (s * .150, -.300, 1.108), (s * .213, -.190, 1.135), (s * .240, -.125, 1.178)], [.009, .010, .010, .009, .004], 6)
    ball("Head", INK, (s * .034, -.432, 1.178), (.016, .012, .012), 8)
    tube("Head", GLOW, [(s * .262, .03, 1.225), (s * .235, .115, 1.265), (s * .165, .19, 1.31)], [.006, .022, .005], 10, .7)
for s, eye in ((1, "EyeL"), (-1, "EyeR")):
    c = Vector((s * .185, -.185, 1.315))
    d = Vector((s * .50, -.86, .10)).normalized()
    ball("Head", SKIN2, c - d * .02, (.25, .25, .25), 24)
    tube(eye, SKIN, [c, c + d * .085, c + d * .132], [.125, .098, .066], 22)
    ball(eye, WHITE, c + d * .108, (.128, .128, .128), 20)
    ball(eye, INK, c + d * .140, (.082, .082, .082), 18)
    ball(eye, WHITE, c + d * .172 + Vector((0, 0, .022)), (.024, .024, .024), 10)

# ---------------------------------------------------------------- tail: a spiral
pts, rad = [], []
for k in range(15):
    t = k / 14
    if t < .28:
        q = t / .28
        pts.append((0, .20 + .30 * q, .47 - .13 * q + .05 * math.sin(q * 3.14)))
    else:
        q = (t - .28) / .72
        a = -1.25 + q * 9.2
        r = .235 * (1 - q) ** .8 + .035
        pts.append((0, .52 + r * math.cos(a) * 1.0 + .02, .545 + r * math.sin(a)))
    rad.append(.098 * (1 - t) ** .9 + .020)
tube("Tail", SKIN, pts, rad, 16)
for k in (2, 4, 6, 8):
    p, r = Vector(pts[k]), rad[k]
    d = (Vector(pts[k + 1]) - Vector(pts[k - 1])).normalized()
    ang = math.degrees(math.atan2(d.z, d.y))
    torus("Tail", GLOW, p, r * .985, .011, rot=(ang - 90, 0, 0), seg=22, n=8)

# ---------------------------------------------------------------- arms and legs
for s, part in ((1, "ArmL"), (-1, "ArmR")):
    tube(part, SKIN, [(s * .17, -.01, .86), (s * .275, -.01, .80), (s * .325, -.02, .66), (s * .335, -.05, .535)], [.075, .070, .054, .058], 16)
    torus(part, TRIM, (s * .334, -.043, .572), .060, .015, rot=(-12, s * 6, 0), seg=24)
    ball(part, SKIN2, (s * .336, -.058, .495), (.125, .125, .115), 18)
    for k in range(3):  # two fingers one way, a thumb the other
        o = (-.032, .032)[k] if k < 2 else 0
        y = -.085 if k < 2 else -.005
        tube(part, SKIN2, [(s * .336 + o, y + .02, .47), (s * .336 + o, y, .425), (s * .336 + o, y - (.012 if k < 2 else -.012), .392)], [.034, .031, .022], 10)
for s, part in ((1, "LegL"), (-1, "LegR")):
    x = s * .15
    ball(part, SKIN, (x, .03, .37), (.23, .25, .24), 22)
    tube(part, SKIN, [(x, .03, .36), (x * 1.08, .015, .22), (x * 1.12, .03, .09)], [.095, .072, .066], 16)
    torus(part, TRIM, (x * 1.12, .027, .118), .068, .016, seg=24)
    ball(part, SKIN2, (x * 1.12, -.02, .062), (.17, .22, .118), 20)
    for k in range(3):
        o = (k - 1) * .062
        ball(part, SKIN2, (x * 1.12 + o, -.125 + abs(k - 1) * .02, .042), (.072, .13, .078), 14)

export("chameleon",
       {"Body": (0, 0, .40), "Head": (0, 0, 1.03), "EyeL": (.185, -.185, 1.315), "EyeR": (-.185, -.185, 1.315), "Tail": (0, .2, .47),
        "ArmL": (.19, 0, .85), "ArmR": (-.19, 0, .85), "LegL": (.15, .03, .40), "LegR": (-.15, .03, .40)},
       {"Head": "Body", "ArmL": "Body", "ArmR": "Body", "Tail": "Body", "EyeL": "Head", "EyeR": "Head"})
