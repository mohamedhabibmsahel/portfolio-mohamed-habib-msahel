"""Builds the mascot who leaps: a desert hare on spring boots.

    python hare.py            -> ../public/world/hare.glb
    python hare.py --preview p.png   also renders a still

The ears are his Tail part, so that they swing as he runs.
"""
from figure import Vector, ball, box, export, lathe, material, math, rounded, torus, tube

FUR = material("Fur", (238, 206, 160), .85)
SAND = material("Sand", (212, 164, 108), .85)
CREAM = material("Cream", (255, 244, 224), .85)
ROSE = material("Rose", (244, 150, 150), .7)
WHITE = material("White", (255, 255, 255), .3)
INK = material("Ink", (24, 20, 26), .35)
JACKET = material("Jacket", (22, 118, 122), .7)
SEAM = material("Seam", (14, 84, 92), .7)
BOOT = material("Boot", (226, 74, 44), .42)
STEEL = material("Steel", (196, 204, 220), .25, .7)
SOLE = material("Sole", (40, 36, 52), .7)
STRAP = material("Strap", (250, 190, 60), .5)

# ---------------------------------------------------------------- body in a short jacket
tube("Body", FUR, [(0, .02, .42), (0, .02, .56), (0, .0, .74), (0, -.01, .92)], [.20, .235, .205, .14], 30)
ball("Body", CREAM, (0, -.10, .56), (.32, .30, .34), 26)
lathe("Body", JACKET, [(.236, .60), (.250, .62), (.245, .72), (.215, .84), (.165, .93), (.12, .95), (.12, .90), (.16, .84), (.20, .74), (.215, .62)], (0, .005, 0), (1, .98), 40)
torus("Body", SEAM, (0, .005, .615), .243, .020, seg=40)
torus("Body", STRAP, (0, -.005, .935), .135, .034, seg=32, n=10)
for s in (-1, 1):
    tube("Body", STRAP, [(s * .02, -.14, .925), (s * .055, -.215, .85), (s * .045, -.262, .74)], [.034, .034, .022], 10, .4)
    box("Body", SEAM, (s * .125, -.205, .70), (.085, .02, .07), (0, 0, s * 26), .01)
for z in (.68, .76, .84):
    ball("Body", STEEL, (0, -.250 + max(0, z - .70) * .35, z), (.030, .022, .030), 10)
ball("Body", CREAM, (0, .27, .50), (.19, .17, .19), 20)

# ---------------------------------------------------------------- head
ball("Head", FUR, (0, -.02, 1.19), (.52, .50, .47), 36)
ball("Head", CREAM, (0, -.19, 1.105), (.30, .25, .22), 26)
for s, eye in ((1, "EyeL"), (-1, "EyeR")):
    ball("Head", CREAM, (s * .155, -.150, 1.11), (.20, .22, .18), 22)
    at = Vector((s * .128, -.222, 1.238))
    ball(eye, WHITE, at, (.128, .080, .168), 22)
    ball(eye, INK, at + Vector((-s * .010, -.026, -.006)), (.086, .052, .124), 18)
    ball(eye, WHITE, at + Vector((s * .012, -.052, .034)), (.030, .014, .036), 10)
    ball("Head", ROSE, (s * .205, -.205, 1.135), (.07, .05, .045), 14)
    tube("Head", SAND, [(s * .075, -.232, 1.355), (s * .135, -.218, 1.375), (s * .195, -.170, 1.355)], [.010, .016, .006], 8)
    for k in (-1, 1):  # whiskers
        tube("Head", INK, [(s * .11, -.285, 1.09 + k * .012), (s * .22, -.29, 1.095 + k * .035), (s * .31, -.25, 1.10 + k * .062)], [.0045, .004, .0015], 5)
ball("Head", ROSE, (0, -.318, 1.145), (.062, .045, .045), 14)
tube("Head", INK, [(0, -.322, 1.125), (0, -.318, 1.090), (.045, -.298, 1.072)], [.006, .006, .003], 6)
tube("Head", INK, [(0, -.318, 1.090), (-.045, -.298, 1.072)], [.006, .003], 6)
box("Head", WHITE, (0, -.306, 1.066), (.058, .016, .042), (6, 0, 0), .006)
for k in range(3):
    tube("Head", SAND, [((k - 1) * .02, -.10, 1.40), ((k - 1) * .06, -.16, 1.455 + k % 2 * .02), ((k - 1) * .10, -.205, 1.44)], [.036, .024, .004], 8)

# ---------------------------------------------------------------- ears: very long, swept back
for s in (-1, 1):
    tube("Tail", FUR, [(s * .10, .02, 1.38), (s * .145, .12, 1.52), (s * .185, .31, 1.605), (s * .205, .52, 1.565), (s * .20, .66, 1.47)], [.062, .098, .108, .078, .012], 20, .42)
    tube("Tail", ROSE, [(s * .108, .015, 1.415), (s * .148, .105, 1.550), (s * .187, .30, 1.640), (s * .205, .49, 1.596)], [.024, .060, .066, .010], 16, .34)
    tube("Tail", SAND, [(s * .206, .545, 1.553), (s * .206, .60, 1.52), (s * .200, .675, 1.462)], [.077, .056, .012], 18, .46)

# ---------------------------------------------------------------- arms, and legs in spring boots
for s, part in ((1, "ArmL"), (-1, "ArmR")):
    tube(part, JACKET, [(s * .17, 0, .85), (s * .265, 0, .77), (s * .305, -.02, .65)], [.082, .076, .066], 18)
    torus(part, SEAM, (s * .305, -.021, .648), .064, .018, rot=(-8, s * 10, 0), seg=26)
    tube(part, FUR, [(s * .305, -.02, .65), (s * .315, -.04, .56)], [.052, .048], 14)
    ball(part, CREAM, (s * .318, -.055, .505), (.125, .135, .125), 18)
for s, part in ((1, "LegL"), (-1, "LegR")):
    x = s * .135
    ball(part, FUR, (x, .02, .43), (.22, .27, .24), 22)
    tube(part, BOOT, [(x, .02, .40), (x, .01, .30), (x, -.005, .235)], [.098, .100, .104], 22)
    torus(part, STRAP, (x, .018, .385), .100, .022, seg=28)
    ball(part, BOOT, (x, -.055, .235), (.21, .30, .13), 24)
    box(part, SOLE, (x, -.045, .185), (.20, .31, .035), bevel=.012)
    pts = [(x + math.cos(t) * .068, -.03 + math.sin(t) * .085, .172 - .125 * t / (math.pi * 6)) for t in (math.pi * 2 * 3 * k / 30 for k in range(31))]
    tube(part, STEEL, pts, [.013] * 31, 8, steps=2)
    box(part, SOLE, (x, -.045, .022), (.22, .33, .044), bevel=.018)

export("hare",
       {"Body": (0, 0, .44), "Head": (0, 0, .97), "EyeL": (.128, -.222, 1.238), "EyeR": (-.128, -.222, 1.238), "Tail": (0, .02, 1.38),
        "ArmL": (.18, 0, .84), "ArmR": (-.18, 0, .84), "LegL": (.135, .02, .44), "LegR": (-.135, .02, .44)},
       {"Head": "Body", "ArmL": "Body", "ArmR": "Body", "EyeL": "Head", "EyeR": "Head", "Tail": "Head"})
