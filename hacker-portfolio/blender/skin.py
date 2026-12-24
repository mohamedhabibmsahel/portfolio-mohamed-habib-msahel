"""Makes everything that can be seen on a map solid.

The scripts give the large things simple collision boxes by hand. This finds
whatever is left: it samples every surface, keeps the points that could still
end up inside the mascot somewhere he is able to stand, jump, fly or teleport
to, and wraps those points in small boxes.
"""
import math

from kit import np

HALF, TALL = .46, 2.2  # his collision box, as in src/world/engine.ts
DEEP = .3  # a surface this far inside him is one that passes through him


def surface(meshes):
    """Points about .25 apart on every face, in three.js axes, and which of them sway."""
    out, soft = [], []
    for bm in meshes:
        sway = bm.loops.layers.uv.get("Sway")
        tri, moves = [], []
        for t in bm.calc_loop_triangles():
            tri.append([c for l in t for c in l.vert.co])
            moves.append(sway is not None and max(max(l[sway].uv) for l in t) > 0)
        if not tri:
            continue
        T, moves = np.array(tri, np.float32).reshape(-1, 3, 3), np.array(moves)
        e = np.stack([T[:, 1] - T[:, 0], T[:, 2] - T[:, 0], T[:, 2] - T[:, 1]])
        size = np.linalg.norm(e, axis=2).max(0)
        steps = np.ceil(np.maximum(size, .01) / .25).astype(int)
        for n in np.unique(steps):
            pick = steps == n
            i, j = np.array([(i, j) for i in range(n + 1) for j in range(n + 1 - i)], np.float32).T / n
            for part in np.array_split(np.flatnonzero(pick), max(1, int(pick.sum() * len(i) / 2e6))):
                p = T[part, None, 0] + e[0][part, None] * i[:, None] + e[1][part, None] * j[:, None]
                p, s = p.reshape(-1, 3), np.repeat(moves[part], len(i))
                _, u = np.unique(np.round(p / .15).astype(int), axis=0, return_index=True)
                out.append(p[u])
                soft.append(s[u])
    p, s = np.concatenate(out), np.concatenate(soft)
    _, u = np.unique(np.round(p / .15).astype(int), axis=0, return_index=True)
    return np.stack([p[u, 0], p[u, 2], -p[u, 1]], 1), s[u]


def exposed(P, boxes, tower):
    """Which points can be deep inside him while he touches no box."""
    order = np.argsort(P[:, 0])
    Q = P[order]
    found = np.zeros(len(Q), bool)
    k = HALF - DEEP
    for h in (.4, .9, 1.5, 2.0):
        for dx, dz in ((0, 0), (k, 0), (-k, 0), (0, k), (0, -k)):
            x, y, z = Q[:, 0] + dx, Q[:, 1] - h, Q[:, 2] + dz
            free = y >= 0
            for b in boxes:
                lo, hi = np.searchsorted(x, (b[0] - HALF, b[3] + HALF))
                s = slice(lo, hi)
                free[s] &= ~((y[s] + TALL > b[1]) & (y[s] < b[4]) & (z[s] + HALF > b[2]) & (z[s] - HALF < b[5]))
            if tower:  # the lighthouse is round, and the game works it out
                free &= ~((np.hypot(x, z) < 3.4 - np.maximum(0, y - 1) * .072 + HALF) & (y < 19))
            found |= free
    out = np.zeros(len(Q), bool)
    out[order] = found
    return out


def wrap(P, cell, fill=False):
    """Boxes round the points: neighbouring cells are joined while they are all full."""
    cells = {}
    for p, c in zip(P, map(tuple, np.floor(P / cell).astype(int))):
        lo, hi = cells.setdefault(c, (p.copy(), p.copy()))
        np.minimum(lo, p, lo)
        np.maximum(hi, p, hi)
    if fill:  # a crown of leaves is solid all through
        columns = {}
        for x, y, z in list(cells):
            columns.setdefault((x, z), []).append(y)
        for (x, z), ys in columns.items():
            for y in range(min(ys), max(ys)):
                if (x, y, z) not in cells and max(ys) - min(ys) < 8:
                    o = np.array([x, y, z]) * cell
                    cells[(x, y, z)] = (o.astype(np.float32), (o + cell).astype(np.float32))
    left, out = set(cells), []
    for c in sorted(cells):
        if c not in left:
            continue
        size = [1, 1, 1]
        for axis in (0, 2, 1):
            while True:
                q = list(size)
                q[axis] = 1
                o = list(c)
                o[axis] += size[axis]
                more = [(o[0] + i, o[1] + j, o[2] + k) for i in range(q[0]) for j in range(q[1]) for k in range(q[2])]
                if not all(m in left for m in more):
                    break
                size[axis] += 1
        group = [(c[0] + i, c[1] + j, c[2] + k) for i in range(size[0]) for j in range(size[1]) for k in range(size[2])]
        left.difference_update(group)
        lo = np.min([cells[g][0] for g in group], 0)
        hi = np.max([cells[g][1] for g in group], 0)
        mid, half = (lo + hi) / 2, np.maximum((hi - lo) / 2, .05)
        out.append([round(float(v), 2) for v in (*(mid - half), *(mid + half))])
    return out


def skin(meshes, boxes, radius, half=None, extra=()):
    """The boxes that are missing. `extra` is solid too, but made by the game."""
    P, soft = surface(meshes)
    x, z = np.abs(P[:, 0]), np.abs(P[:, 2])
    on = (x < half[0]) & (z < half[1]) if half else np.hypot(x, z) < radius + 1
    if not half:  # and the pier
        on |= (P[:, 0] < 0) & (x < 110) & (z < 6)
    keep = on & (P[:, 1] > .4)
    P, soft = P[keep], soft[keep]
    solid = [list(b) for b in boxes] + [list(b) for b in extra]
    made = []
    for _ in range(3):  # a new box can leave a corner of its neighbour bare
        bare = exposed(P, solid + made, not half)
        if not bare.any():
            break
        new = wrap(P[bare & ~soft], .5) + wrap(P[bare & soft], 1.0, True)
        print("skin", int(bare.sum()), "points ->", len(new), "boxes")
        made += new
    print("still bare", int(exposed(P, solid + made, not half).sum()))
    return made
