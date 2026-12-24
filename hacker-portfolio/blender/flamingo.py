"""Builds the mascot who flies: a young flamingo from the lake of Tunis, in a pilot's cap.

    python flamingo.py            -> ../public/world/flamingo.glb
    python flamingo.py --preview p.png   also renders a still

The wings are his arms: they hang folded at his sides and open when they are raised.
"""
from figure import Vector, ball, box, cyl, export, feather, lathe, material, math, rounded, torus, tube

PINK = material("Pink", (255, 128, 158), .62)
ROSE = material("Rose", (240, 78, 122), .6)
CORAL = material("Coral", (255, 92, 84), .6)
PALE = material("Pale", (255, 214, 214), .65)
INK = material("Ink", (26, 24, 32), .42)
LEATHER = material("Leather", (110, 62, 38), .62)
FUR = material("Fur", (244, 226, 196), .9)
BRASS = material("Brass", (214, 160, 62), .28, .5)
GLASS = material("Glass", (98, 206, 228), .1, 0, .25)
WHITE = material("White", (255, 255, 255), .3)
SCARF = material("Scarf", (32, 122, 196), .7)
LEG = material("Leg", (238, 104, 118), .55)

# ---------------------------------------------------------------- body: an egg, with a tuft of a tail
ball("Body", PINK, (0, .03, .74), (.60, .70, .56), 36)
ball("Body", PALE, (0, -.10, .71), (.46, .52, .46), 28)
for k, (x, z, l) in enumerate(((0, .86, .34), (-.09, .83, .29), (.09, .83, .29), (0, .79, .26), (-.14, .78, .2), (.14, .78, .2))):
    tube("Body", (ROSE, PINK, PINK, CORAL, ROSE, ROSE)[k], [(x * .5, .28, z - .04), (x, .28 + l * .6, z + .02), (x * 1.5, .28 + l, z + .11)], [.08, .06, .012], 10, .6)

# ---------------------------------------------------------------- neck and head
tube("Body", PINK, [(0, -.17, .86), (0, -.30, .98), (0, -.26, 1.12), (0, -.13, 1.24)], [.17, .118, .10, .105], 18)
torus("Body", SCARF, (0, -.255, .985), .118, .048, rot=(-32, 0, 0), seg=28, n=10)
torus("Body", SCARF, (0, -.265, 1.045), .105, .042, rot=(-10, 0, 0), seg=28, n=10)
ball("Head", PINK, (0, -.10, 1.40), (.46, .46, .42), 36)
ball("Head", PALE, (0, -.20, 1.355), (.34, .30, .27), 26)
# beak: pale, then coral, then the black hook
tube("Head", PALE, [(0, -.28, 1.35), (0, -.36, 1.35), (0, -.42, 1.335)], [.098, .088, .080], 18, .8)
tube("Head", CORAL, [(0, -.41, 1.337), (0, -.455, 1.315), (0, -.485, 1.285)], [.081, .077, .070], 18, .8)
tube("Head", INK, [(0, -.483, 1.288), (0, -.505, 1.245), (0, -.500, 1.205), (0, -.482, 1.180)], [.071, .062, .040, .008], 18, .8)
for s, eye in ((1, "EyeL"), (-1, "EyeR")):
    at = Vector((s * .135, -.292, 1.425))
    ball(eye, WHITE, at, (.120, .070, .145), 20)
    ball(eye, INK, at + Vector((-s * .012, -.024, -.004)), (.078, .042, .102), 18)
    ball(eye, WHITE, at + Vector((s * .008, -.046, .030)), (.026, .012, .030), 10)
    ball("Head", ROSE, (s * .175, -.235, 1.315), (.075, .05, .045), 14)  # cheeks
# the cap, with its goggles pushed up
lathe("Head", LEATHER, [(.001, .232), (.075, .222), (.150, .186), (.205, .125), (.236, .045), (.240, .012), (.225, .010), (.001, .02)], (0, -.075, 1.425), (1, 1.0), 36, (-14, 0, 0))
torus("Head", FUR, (0, -.075, 1.436), .232, .030, rot=(-14, 0, 0), seg=40, n=10)
for s in (-1, 1):
    tube("Head", LEATHER, [(s * .222, -.045, 1.44), (s * .245, -.04, 1.35), (s * .225, -.05, 1.265)], [.055, .072, .030], 14, .35)
    ball("Head", BRASS, (s * .265, -.045, 1.345), (.03, .035, .035), 10)
    cyl("Head", LEATHER, (s * .092, -.256, 1.560), .088, .05, (62, 0, s * 10), seg=26)
    torus("Head", BRASS, (s * .096, -.284, 1.574), .080, .016, rot=(62, 0, s * 10), seg=28)
    lathe("Head", GLASS, rounded(.074, .024, .010), (s * .096, -.288, 1.576), rot=(62, 0, s * 10), seg=26)
box("Head", BRASS, (0, -.292, 1.572), (.05, .02, .022), (-28, 0, 0), .006)
torus("Head", INK, (0, -.075, 1.505), .206, .018, rot=(-20, 0, 0), seg=36, flat=1.8)
for k in range(3):  # a tuft that got out
    tube("Head", ROSE, [((k - 1) * .02, .12, 1.52), ((k - 1) * .05, .20, 1.55 + k % 2 * .03), ((k - 1) * .09, .27, 1.52 + k % 2 * .05)], [.03, .022, .004], 8)

# ---------------------------------------------------------------- wings, hanging down when folded
for s, part in ((1, "ArmL"), (-1, "ArmR")):
    x = s * .315
    ball(part, PINK, (x * .97, .0, .80), (.15, .34, .26), 22)
    for row, (mat, n, z0, length, width, off) in enumerate(((INK, 5, .70, .47, .13, .0), (ROSE, 6, .74, .36, .13, .016), (PINK, 6, .80, .25, .13, .030))):
        for k in range(n):
            u = k / (n - 1) * 2 - 1
            y = u * (.15 + row * .005)
            feather(part, mat, (x + s * off, y * .8 + .01, z0), (x + s * (off + .035), y * 1.45 + .09, z0 - length * (1 - .22 * abs(u - .3))), width, .016, (s * .022, 0, 0))

# ---------------------------------------------------------------- legs: thin, with a knee and a webbed foot
for s, part in ((1, "LegL"), (-1, "LegR")):
    x = s * .125
    ball(part, PINK, (x, .03, .50), (.19, .20, .16), 20)
    tube(part, LEG, [(x, .03, .47), (x, .035, .36), (x, .05, .27)], [.042, .034, .036], 12)
    ball(part, ROSE, (x, .05, .265), (.092, .092, .088), 14)
    tube(part, LEG, [(x, .05, .265), (x, .03, .15), (x, .01, .045)], [.036, .031, .036], 12)
    for a in (-30, 0, 30):
        t = math.radians(a)
        tube(part, LEG, [(x, .02, .045), (x + math.sin(t) * .12, .02 - math.cos(t) * .12, .034), (x + math.sin(t) * .235, .02 - math.cos(t) * .235, .022)], [.036, .034, .020], 10, .7)
    for a in (-15, 15):  # the web between the toes
        t = math.radians(a)
        ball(part, ROSE, (x + math.sin(t) * .115, .02 - math.cos(t) * .115, .020), (.10, .20, .024), 14)
    tube(part, LEG, [(x, .02, .04), (x, .10, .022)], [.030, .014], 8)

export("flamingo",
       {"Body": (0, 0, .50), "Head": (0, -.13, 1.22), "EyeL": (.135, -.292, 1.425), "EyeR": (-.135, -.292, 1.425),
        "ArmL": (.30, 0, .88), "ArmR": (-.30, 0, .88), "LegL": (.125, .03, .50), "LegR": (-.125, .03, .50)},
       {"Head": "Body", "ArmL": "Body", "ArmR": "Body", "EyeL": "Head", "EyeR": "Head"})
