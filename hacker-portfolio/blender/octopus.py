"""Builds the mascot who climbs: an octopus on dry land, under a brass diving helmet's rim.

    python octopus.py            -> ../public/world/octopus.glb
    python octopus.py --preview p.png   also renders a still

Two of the eight arms are hands and two are feet; the other four trail behind.
"""
from figure import Vector, ball, export, lathe, material, math, rounded, torus, tube

SKIN = material("Skin", (122, 84, 214), .5)
DEEP = material("Deep", (82, 48, 164), .55)
SUCK = material("Suck", (255, 190, 206), .6)
SPOT = material("Spot", (172, 138, 246), .5)
WHITE = material("White", (255, 255, 255), .3)
INK = material("Ink", (20, 18, 30), .35)
BLUSH = material("Blush", (255, 128, 168), .6)
BRASS = material("Brass", (222, 164, 58), .28, .5)
GLASS = material("Glass", (110, 220, 236), .1, 0, .3)
CAP = material("Cap", (206, 48, 48), .75)
RIB = material("Rib", (168, 32, 38), .8)


def arm(part, pts, radii, inner):
    """A tentacle, paler underneath, with two rows of suckers along `inner`."""
    tube(part, SKIN, pts, radii, 18)
    P = [Vector(p) for p in pts]
    way = Vector(inner).normalized()
    for i in range(len(P) - 1):
        d = (P[i + 1] - P[i]).normalized()
        side = d.cross(way).normalized()
        for k in range(2):
            t = (k + .5) / 2
            r = radii[i] + (radii[i + 1] - radii[i]) * t
            for s in (-1, 1):
                c = P[i].lerp(P[i + 1], t) + (way * .88 + side * s * .42) * r
                ball(part, SUCK, c, (r * .55, r * .55, r * .55), 10)


# ---------------------------------------------------------------- body: a skirt where the arms begin
lathe("Body", SKIN, [(.001, .40), (.15, .40), (.25, .45), (.275, .54), (.245, .66), (.205, .78), (.19, .92), (.001, .95)], (0, .01, 0), (1, .95), 36)
lathe("Body", BRASS, [(.23, -.035), (.262, -.02), (.268, .02), (.236, .04), (.205, .02)], (0, .0, .90), (1, .97), 40)
for k in range(8):  # bolts round the collar
    a = math.radians(22.5 + 45 * k)
    ball("Body", BRASS, (math.cos(a) * .262, math.sin(a) * .254, .905), (.045, .045, .045), 10)
lathe("Body", BRASS, rounded(.078, .05, .015), (0, -.262, .70), rot=(84, 0, 0), seg=28)  # a pressure gauge
lathe("Body", WHITE, rounded(.060, .010, .004), (0, -.292, .703), rot=(84, 0, 0), seg=26)
tube("Body", CAP, [(0, -.300, .703), (.022, -.301, .732)], [.007, .003], 6)
for s in (-1, 1):
    arm("Body", [(s * .15, .15, .47), (s * .24, .30, .34), (s * .30, .42, .17), (s * .40, .50, .075), (s * .50, .44, .07)], [.10, .085, .066, .050, .014], (0, -.3, -1))
    arm("Body", [(s * .06, .20, .47), (s * .08, .37, .32), (s * .10, .50, .14), (s * .13, .64, .08), (s * .06, .72, .14)], [.10, .085, .064, .046, .012], (0, -.3, -1))

# ---------------------------------------------------------------- head: one big soft dome
MID, HALF = Vector((0, .04, 1.262)), Vector((.41, .40, .335))
ball("Head", SKIN, MID, HALF * 2, 48)
lathe("Head", SKIN, [(.20, .90), (.235, .96), (.29, 1.04), (.345, 1.13), (.30, 1.2)], (0, .015, 0), (1, .97), 44)
for a, up, r in ((58, 32, .075), (20, 12, .06), (165, 14, .085), (92, 14, .095), (205, 40, .055), (70, 4, .05), (128, 8, .055)):
    n = Vector((math.cos(math.radians(a)) * math.cos(math.radians(up)), math.sin(math.radians(a)) * math.cos(math.radians(up)), math.sin(math.radians(up))))
    at = MID + Vector(n[k] * HALF[k] for k in range(3))
    lathe("Head", SPOT, rounded(r, .02, .009), at, rot=(0, 90 - up, a), seg=24)  # flat spots
for s, eye in ((1, "EyeL"), (-1, "EyeR")):
    at = Vector((s * .150, -.300, 1.225))
    ball(eye, WHITE, at, (.185, .13, .215), 24)
    ball(eye, INK, at + Vector((-s * .012, -.042, -.006)), (.122, .08, .15), 20)
    ball(eye, WHITE, at + Vector((s * .016, -.080, .038)), (.044, .02, .05), 10)
    ball(eye, WHITE, at + Vector((-s * .035, -.080, -.035)), (.022, .014, .025), 8)
    ball("Head", BLUSH, (s * .262, -.235, 1.095), (.09, .05, .055), 14)
    tube("Head", DEEP, [(s * .08, -.318, 1.395), (s * .15, -.300, 1.418), (s * .23, -.245, 1.392)], [.012, .019, .007], 8)
torus("Head", DEEP, (0, -.335, 1.095), .036, .016, rot=(74, 0, 0), seg=22)
# a knitted cap, worn on one side as divers do
lathe("Head", CAP, [(.001, .13), (.08, .12), (.15, .09), (.195, .04), (.205, -.01), (.001, -.012)], (-.05, .12, 1.545), (1, 1), 36, (-20, -8, 0))
torus("Head", RIB, (-.05, .118, 1.542), .200, .036, rot=(-20, -8, 0), seg=40, n=10)

# ---------------------------------------------------------------- the four that do the work
for s, part in ((1, "ArmL"), (-1, "ArmR")):
    arm(part, [(s * .20, -.03, .78), (s * .33, -.05, .74), (s * .42, -.09, .60), (s * .43, -.15, .44), (s * .50, -.20, .34), (s * .57, -.16, .40)], [.085, .080, .068, .056, .042, .012], (-s * .4, -1, 0))
for s, part in ((1, "LegL"), (-1, "LegR")):
    arm(part, [(s * .13, -.03, .50), (s * .20, -.05, .34), (s * .22, -.06, .17), (s * .25, -.15, .070), (s * .31, -.30, .062), (s * .28, -.38, .13)], [.115, .105, .085, .070, .050, .012], (0, .25, -1))

export("octopus",
       {"Body": (0, 0, .48), "Head": (0, 0, .97), "EyeL": (.150, -.300, 1.225), "EyeR": (-.150, -.300, 1.225),
        "ArmL": (.20, -.03, .78), "ArmR": (-.20, -.03, .78), "LegL": (.13, -.02, .50), "LegR": (-.13, -.02, .50)},
       {"Head": "Body", "ArmL": "Body", "ArmR": "Body", "EyeL": "Head", "EyeR": "Head"})
