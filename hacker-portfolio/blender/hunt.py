"""Chooses where the challenges are: bugs to find and a course to run.

    python hunt.py    -> ../src/world/hunt.json

It works out everywhere the mascot can stand and walk or jump to from the
start, then hides the bugs in the most closed-in corners and lays the hoops of
the course through the open. Run it again after a map's boxes have changed.
"""
import heapq
import json
import math
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
WORLD = os.path.join(HERE, "../src/world")
BODY, TALL, RING = .46, 2.2, 1.0
S = .5  # grid
BUGS, HOOPS = 8, 9


def spots(name):
    L = json.load(open(f"{WORLD}/{name}.json"))
    round_ = not L.get("half")
    boxes = L["boxes"] + L["skin"] + [[x - .45, y, z - .45, x + .45, y + 1, z + .45] for x, y, z, _ in L["cats"]]
    if L.get("keys"):
        k = L["keys"]
        boxes.append([min(q[2] - q[4] / 2 for q in k), 0, min(q[3] - q[5] / 2 for q in k), max(q[2] + q[4] / 2 for q in k), 1.75, max(q[3] + q[5] / 2 for q in k)])
    hx, hz = (L["radius"] - 2,) * 2 if round_ else (L["half"][0] - 2, L["half"][1] - 2)
    near, wide = {}, {}
    for b in boxes:
        for grid, m in ((near, BODY), (wide, RING)):
            for i in range(math.ceil((b[0] - m) / S), math.floor((b[3] + m) / S) + 1):
                for j in range(math.ceil((b[2] - m) / S), math.floor((b[5] + m) / S) + 1):
                    grid.setdefault((i, j), []).append(b)
    level = {}
    for i in range(-int(hx / S), int(hx / S) + 1):
        for j in range(-int(hz / S), int(hz / S) + 1):
            x, z = i * S, j * S
            r = math.hypot(x, z)
            if round_ and (r > hx or r < 5):
                continue
            here, around = near.get((i, j), ()), wide.get((i, j), ())
            ys = [.1] + sorted({b[4] for b in here if b[4] > .1})
            ok = [y for y in ys if not any(b[4] > y + .02 and b[1] < y + TALL for b in here)
                  and not any(b[4] > y + 1.05 and b[1] < y + 2.3 for b in around)]
            if ok:
                level[(i, j)] = ok
    home = next(p for p in L["places"] if p["id"] == "home")["land"]
    start = min(((i, j, y) for (i, j), ys in level.items() for y in ys if y < .5), key=lambda c: math.hypot(c[0] * S - home[0], c[1] * S - home[2]))

    def flood(src, rise, *also):
        far = {c: 0 for c in (src, *also)}
        heap = [(0, c) for c in far]
        while heap:
            d, c = heapq.heappop(heap)
            if d > far[c]:
                continue
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    for y in level.get((c[0] + a, c[1] + b), ()) if a or b else ():
                        n, e = (c[0] + a, c[1] + b, y), d + S * math.hypot(a, b) + max(0, y - c[2]) * 1.5
                        if y - c[2] <= rise and e < far.get(n, 1e9):
                            far[n] = e
                            heapq.heappush(heap, (e, n))
        return far

    def closed(x, y, z):
        """How many of 16 directions end at something within a few steps."""
        n = 0
        for k in range(16):
            a = k * math.pi / 8
            for d in (1.5, 2.5, 3.5, 4.5):
                px, pz = x + math.cos(a) * d, z + math.sin(a) * d
                if any(b[0] < px < b[3] and b[1] < y + 1 < b[4] and b[2] < pz < b[5] for b in near.get((round(px / S), round(pz / S)), ())):
                    n += 1
                    break
        return n

    def away(c, others, m):
        return all(math.hypot(c[0] * S - o[0], c[1] * S - o[2]) > m for o in others)

    road = lambda c: round_ and 55 < math.hypot(c[0], c[1]) * S < 63.5
    mat = L.get("mat")
    moving = lambda c: mat and abs(c[0] * S - mat[0]) < mat[2] / 2 + 2 and abs(c[1] * S - mat[1]) < mat[3] / 2 + 2
    roofs = [p for p in L["places"]]
    onroof = lambda c: any(abs(c[0] * S - p["center"][0]) <= p["half"][0] and abs(c[1] * S - p["center"][2]) <= p["half"][1] and c[2] > p["center"][1] - .5 for p in roofs)
    rnd = random.Random(4)
    tops = []  # he crosses to these with his power, and can drop down from them
    for p in roofs:
        x, y, z = p["land"]
        tops += [(c[0], c[1], q) for c in [(round(x / S), round(z / S))] for q in level.get(c, ()) if abs(q - y) < .5]
    walk = flood(start, 2.3, *tops)
    free = [c for c in walk if not road(c) and not moving(c) and not onroof(c)]
    taken = [home] + L["tokens"]

    high = [c for c in free if c[2] > 2.4]
    low = [c for c in free if c[2] <= 1.8]
    bugs = []
    for pool, want in ((high, 3), (low, BUGS)):
        pool = rnd.sample(pool, min(len(pool), 2500))
        pool = sorted(pool, key=lambda c: -closed(c[0] * S, c[2], c[1] * S) - rnd.random())
        for c in pool:
            if len(bugs) >= want:
                break
            if away(c, taken, 5) and away(c, [home], 12) and away(c, bugs, 17):
                bugs.append([c[0] * S, round(c[2], 2), c[1] * S])

    # the course: once round the map, up on something every other time
    easy = flood(start, 2.0)
    open_ = [c for c in easy if not road(c) and not moving(c) and not onroof(c)]
    a0 = math.atan2(home[2], home[0])
    course, length, at = [], 0, start
    for k in range(HOOPS):
        a = a0 + (k + .6) * 2 * math.pi / (HOOPS + .4)
        rx, rz = hx * (.62 if round_ else .72), hz * (.62 if round_ else .72)
        want = (math.cos(a) * rx, math.sin(a) * rz)
        reach = 11
        while not (cand := [c for c in open_ if math.hypot(c[0] * S - want[0], c[1] * S - want[1]) < reach]):
            reach += 3
        cand = rnd.sample(cand, min(len(cand), 500))
        def worth(c):
            up = c[2] if k % 2 else -c[2]
            return max(-1, min(up, 4.5)) * 4 - closed(c[0] * S, c[2], c[1] * S) - (0 if away(c, course, 9) else 50)
        c = max(cand, key=worth)
        far = flood(at, 2.0).get(c)
        length += far
        course.append([c[0] * S, round(c[2], 2), c[1] * S])
        at = c
    if L.get("vents"):  # under the sea the hoops hang in the water
        crowded = lambda x, y, z: any(b[0] - 3 < x < b[3] + 3 and b[1] - 3 < y + 1 < b[4] + 3 and b[2] - 3 < z < b[5] + 3 for b in L["boxes"])
        for k, c in enumerate(course):
            for up in ((3, 9, 15, 7)[k % 4], 12, 17, 22):
                if not crowded(c[0], c[1] + up, c[2]):
                    c[1] = round(c[1] + up, 2)
                    break
    print(name, "bugs", [(b, closed(*b)) for b in bugs], "\n  course", course, round(length))
    assert len(bugs) == BUGS
    return dict(bugs=bugs, course=course, length=round(length))


if __name__ == "__main__":
    json.dump({m: spots(f) for m, f in (("town", "layout"), ("moon", "moon"), ("desk", "desk"), ("reef", "reef"))}, open(f"{WORLD}/hunt.json", "w"), separators=(",", ":"))
