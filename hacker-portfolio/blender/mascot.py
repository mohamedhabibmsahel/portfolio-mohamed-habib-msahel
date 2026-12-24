"""Builds the mascot, a small astronaut with a planet's ring around his helmet.

    python mascot.py            -> ../public/world/mascot.glb
    python mascot.py --preview p.png   also renders a still

Each moving part (Head, Ring, ArmL, ArmR, LegL, LegR, Cape) is its own object
whose origin is its joint, so the site can animate it by rotating nodes. Face is
a patch of the visor with its own texture coordinates: the site draws the eyes
on it, one shape and colour per mood. Front is -Y in Blender, +Z when exported.
"""
import math
import os
import sys

import bpy  # first: it puts Blender's other modules on the path
import addon_utils
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, rough=0.5, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    rgba = (*[((c / 255 + 0.055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in color], 1)
    b.inputs["Base Color"].default_value = rgba
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = rgba
        b.inputs["Emission Strength"].default_value = emit
    return m


YELLOW = material("Yellow", (232, 176, 16), 0.38, 0.1)
BLACK = material("Black", (18, 19, 23), 0.5, 0.0)
GRAPHITE = material("Graphite", (62, 64, 70), 0.5, 0.0)
RUBBER = material("Rubber", (17, 17, 20), 0.7)
GLASS = material("Glass", (7, 8, 11), 0.08, 0.0)
CAPE = material("Cape", (30, 31, 35), 0.8)
LINING = material("Lining", (20, 32, 156), 0.6)
BADGE = material("Badge", (255, 224, 140), 0.4, 0, 1.5)
FACE = material("Face", (255, 255, 255), 0.3)

parts = {}


def add(part, bm, mat, bevel=0.0, solid=0.0, smooth=True, segs=2):
    """Turn a bmesh (in world space) into geometry of `part`."""
    me = bpy.data.meshes.new(part)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(part, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    if solid:
        s = ob.modifiers.new("s", "SOLIDIFY")
        s.thickness, s.offset = solid, 0
    if bevel:
        b = ob.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, segs, "ANGLE"
        b.angle_limit = math.radians(35)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        w = ob.modifiers.new("w", "WEIGHTED_NORMAL")
        w.keep_sharp = False
    parts.setdefault(part, []).append(ob)
    return ob


def box(part, mat, loc, size, rot=(0, 0, 0), bevel=0.03, taper=1.0, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if v.co.z < 0:
            v.co.x *= taper
            v.co.y *= taper
    bm.transform(Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
                 @ Matrix.Diagonal((*size, 1)))
    return add(part, bm, mat, bevel, segs=segs)


def cyl(part, mat, loc, r, depth, rot=(0, 0, 0), r2=None, seg=16, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    bm.transform(Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4())
    return add(part, bm, mat, bevel)


def ball(part, mat, loc, size, seg=20):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=0.5)
    bm.transform(Matrix.Translation(loc) @ Matrix.Diagonal((*size, 1)))
    return add(part, bm, mat)


def lathe(part, mat, prof, loc=(0, 0, 0), scale=(1, 1), seg=32, rot=(0, 0, 0)):
    """Spin a list of (radius, height) around Z."""
    bm = bmesh.new()
    rows = [[bm.verts.new((r * math.cos(t) * scale[0], r * math.sin(t) * scale[1], z)) for t in (2 * math.pi * k / seg for k in range(seg))] for r, z in prof]
    for p, q in zip(rows, rows[1:]):
        for k in range(seg):
            bm.faces.new((p[k], p[(k + 1) % seg], q[(k + 1) % seg], q[k]))
    for r in (rows[0], rows[-1]):
        bm.faces.new(r)
    bm.transform(Matrix.Translation(loc) @ Euler([math.radians(x) for x in rot]).to_matrix().to_4x4())
    return add(part, bm, mat)


def rounded(r, h, b, n=4):
    """Profile of a disc of radius r and height h with edges rounded by b."""
    out = [(.001, -h / 2)] + [(r - b + b * math.sin(t), -h / 2 + b - b * math.cos(t)) for t in (math.pi / 2 * k / n for k in range(n + 1))]
    return out + [(r, -z) for r, z in reversed(out)]


def torus(part, mat, loc, r, t, scale=(1, 1), rot=(0, 0, 0), seg=32, flat=1.0, n=8):
    bm = bmesh.new()
    rows = [[bm.verts.new(((r + t * math.cos(b)) * math.cos(a) * scale[0], (r + t * math.cos(b)) * math.sin(a) * scale[1], t * flat * math.sin(b)))
             for b in (2 * math.pi * j / n for j in range(n))] for a in (2 * math.pi * i / seg for i in range(seg))]
    for i in range(seg):
        for j in range(n):
            bm.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % n], rows[i][(j + 1) % n]))
    bm.transform(Matrix.Translation(loc) @ Euler([math.radians(x) for x in rot]).to_matrix().to_4x4())
    return add(part, bm, mat)


# ---------------------------------------------------------------- helmet
HC, HR, HN = Vector((0, 0.02, 1.27)), (0.475, 0.455, 0.425), 2.3


def front(x, z, off=0.0):
    k = 1 - abs(x / HR[0]) ** HN - abs((z - HC.z) / HR[2]) ** HN
    return HC.y - HR[1] * max(k, 0.0) ** (1 / HN) - off


bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=32, radius=1)
for v in bm.verts:
    d = v.co.normalized()
    k = sum(abs(c) ** HN for c in d) ** (-1 / HN)
    v.co = HC + Vector((d.x * k * HR[0], d.y * k * HR[1], d.z * k * HR[2]))
add("Head", bm, BLACK)


def seam(fn, n, r=.004, mat=RUBBER, closed=True):
    """A thin line following points on the helmet."""
    cu = bpy.data.curves.new("s", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", r, 1
    sp = cu.splines.new("POLY")
    sp.points.add(n - 1)
    sp.use_cyclic_u = closed
    for i in range(n):
        sp.points[i].co = (*fn(i / n if closed else i / (n - 1)), 1)
    ob = bpy.data.objects.new("s", cu)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.update()
    bm = bmesh.new()
    me = bpy.data.meshes.new_from_object(ob)
    bm.from_mesh(me)
    bpy.data.objects.remove(ob)
    add("Head", bm, mat)


def skin(d, off=0.0):
    d = Vector(d).normalized()
    k = sum(abs(c) ** HN for c in d) ** (-1 / HN)
    return HC + Vector((d.x * k * (HR[0] + off), d.y * k * (HR[1] + off), d.z * k * (HR[2] + off)))


# cap panel on top, and the band low at the back
seam(lambda t: skin((math.cos(t * 6.2832) * .62, math.sin(t * 6.2832) * .62 + .08, .74)), 48)
seam(lambda t: skin((math.cos(math.pi * (t * 1.16 - .08)), math.sin(math.pi * (t * 1.16 - .08)), -.36)), 40, .005, GRAPHITE, False)
for x in (-.5, .5):  # rivets
    p = skin((x, -.72, -.62))
    ball("Head", GRAPHITE, p, (.022, .022, .022), 8)
p = skin((.12, 1, -.42))
torus("Head", GRAPHITE, p, .035, .012, rot=(80, 0, 0), seg=16)

# visor: a rounded opening, its rim, the glass, and the face behind it
VC, VW, VH, VN = 1.215, .375, .222, 3.4


def rim(t, k=1.0):
    c, s = math.cos(t), math.sin(t)
    q = (abs(c) ** VN + abs(s) ** VN) ** (-1 / VN)
    return c * q * VW * k, VC + s * q * VH * k


def patch(part, mat, k0, off, dome, uv=False):
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new("UVMap") if uv else None
    n, m = 48, 9
    y = lambda x, z, f: front(x, z, off + dome * (1 - f * f))
    mid = bm.verts.new((0, y(0, VC, 0), VC))
    rows = []
    for j in range(1, m + 1):
        f = j / m
        rows.append([bm.verts.new((x, y(x, z, f), z)) for x, z in (rim(2 * math.pi * i / n, k0 * f) for i in range(n))])
    for i in range(n):
        bm.faces.new((mid, rows[0][(i + 1) % n], rows[0][i]))
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for f in bm.faces:
        if uv:
            for l in f.loops:
                l[layer].uv = (l.vert.co.x / (2 * VW) + .5, (l.vert.co.z - VC) / (2 * VW) + .5)
    add(part, bm, mat)


seam(lambda t: (lambda x, z: (x, front(x, z, .012), z))(*rim(t * 6.2832, 1.03)), 64, .026, GRAPHITE)
patch("Head", GLASS, 1.0, .012, .012)
patch("Face", FACE, .97, .017, .012, uv=True)

# the ring, tilted, on two pins
TILT = Matrix.Translation(HC + Vector((0, 0, .03))) @ Euler((math.radians(-22), math.radians(16), 0)).to_matrix().to_4x4()


def tilted(ob):
    ob.data.transform(TILT)


def band(r0, r1, h, mat, z=0.0):
    b = min(h * .45, (r1 - r0) * .4)
    prof = [(r0, -h / 2 + b), (r0 + b, -h / 2), (r1 - b, -h / 2), (r1, -h / 2 + b), (r1, h / 2 - b), (r1 - b, h / 2), (r0 + b, h / 2), (r0, h / 2 - b)]
    bm = bmesh.new()
    n = 72
    rows = [[bm.verts.new((r * math.cos(a), r * math.sin(a), zz + z)) for r, zz in prof] for a in (2 * math.pi * i / n for i in range(n))]
    for i in range(n):
        for j in range(len(prof)):
            bm.faces.new((rows[i][j], rows[(i + 1) % n][j], rows[(i + 1) % n][(j + 1) % len(prof)], rows[i][(j + 1) % len(prof)]))
    tilted(add("Ring", bm, mat))


band(.63, .765, .034, YELLOW)
band(.722, .727, .040, RUBBER)
for s in (-1, 1):
    turn = (0, 90 * s, 0)
    tilted(lathe("Head", GRAPHITE, rounded(.075, .05, .02), (s * .47, 0, -.02), rot=turn, seg=20))
    tilted(cyl("Head", GRAPHITE, (s * .53, 0, -.01), .03, .14, turn, seg=14))
    tilted(lathe("Head", GRAPHITE, rounded(.055, .045, .018), (s * .6, 0, 0), rot=turn, seg=20))

# ---------------------------------------------------------------- body
lathe("Body", GRAPHITE, [(.19, .80), (.235, .805), (.25, .825), (.235, .85), (.19, .855)], (0, 0, 0), (1, .92))
lathe("Body", BLACK, [(.001, .50), (.19, .50), (.245, .535), (.272, .60), (.275, .68), (.255, .76), (.215, .81), (.001, .82)], (0, 0, 0), (1, .82))
for z, r in ((.485, .205), (.445, .222), (.403, .232)):
    torus("Body", RUBBER, (0, 0, z), r - .03, .032, (1, .84), n=10)
lathe("Body", BLACK, [(.001, .30), (.15, .305), (.215, .335), (.225, .375), (.19, .40), (.001, .40)], (0, 0, 0), (1, .82))
# chest plate and badge, laid on the curve of the chest
B = Matrix.Translation((0, -.213, .665)) @ Euler((math.radians(86), 0, 0)).to_matrix().to_4x4()


def chest(ob):
    ob.data.transform(B)


chest(lathe("Body", GRAPHITE, rounded(1, .03, .012), scale=(.165, .118), seg=40))
chest(lathe("Body", BLACK, rounded(.092, .012, .004), (0, 0, .017), seg=36))
chest(torus("Body", YELLOW, (0, 0, .023), .094, .0075, seg=40))
chest(lathe("Body", BADGE, rounded(.043, .012, .005), (0, 0, .026), seg=28))
chest(torus("Body", RUBBER, (0, 0, .030), .061, .0125, (1, .34), (0, 0, 24), 36, .5))
chest(torus("Body", BADGE, (0, 0, .034), .066, .0062, (1, .34), (0, 0, 24), 36, .8))
for x in (-.13, .13):
    chest(ball("Body", GRAPHITE, (x, .055, .014), (.018, .018, .014), 8))
box("Body", GRAPHITE, (0, .205, .60), (.28, .10, .24), bevel=.04, segs=3)  # life support, under the cape

# ---------------------------------------------------------------- arms
for s, part in ((1, "ArmL"), (-1, "ArmR")):
    ball(part, BLACK, (s * .29, 0, .745), (.17, .18, .17), 22)
    lathe(part, YELLOW, rounded(.04, .012, .004), (s * .371, -.012, .76), rot=(0, 90 * s, 0), seg=20)
    lathe(part, BLACK, rounded(.03, .016, .005), (s * .374, -.012, .76), rot=(0, 90 * s, 0), seg=20)
    for k in range(3):
        torus(part, RUBBER, (s * (.322 + k * .014), -.004 * k, .672 - k * .034), .047, .026, rot=(0, -s * 20, 0), seg=20)
    lathe(part, BLACK, [(.001, .085), (.05, .085), (.066, .07), (.078, .0), (.09, -.07), (.092, -.085), (.001, -.085)], (s * .378, -.02, .535), rot=(0, -s * 14, 0), seg=24)
    lathe(part, YELLOW, rounded(.0985, .02, .008), (s * .397, -.02, .455), rot=(0, -s * 14, 0), seg=28)
    ball(part, RUBBER, (s * .402, -.022, .385), (.115, .12, .125), 18)
    for k in range(3):
        ball(part, RUBBER, (s * .402, -.062 + k * .040, .333), (.062, .046, .085), 12)
    ball(part, RUBBER, (s * .358, -.075, .375), (.05, .05, .085), 12)

# ---------------------------------------------------------------- legs
for s, part in ((1, "LegL"), (-1, "LegR")):
    x = s * .135
    ball(part, BLACK, (x, 0, .325), (.19, .20, .15), 20)
    torus(part, RUBBER, (x, 0, .255), .07, .033, seg=22)
    lathe(part, BLACK, [(.001, .25), (.082, .25), (.098, .235), (.10, .20), (.108, .10), (.001, .10)], (x * 1.12, .01, 0), seg=24)
    torus(part, GRAPHITE, (x * 1.12, .01, .235), .088, .016, seg=24)
    # boot: a big round toe, a heel, and the sole with its stripe
    x *= 1.16
    ball(part, GRAPHITE, (x, -.085, .125), (.27, .29, .235), 26)
    ball(part, BLACK, (x, .045, .125), (.245, .24, .22), 24)
    for mat, z, h, g in ((YELLOW, .062, .02, 1.02), (RUBBER, .03, .055, 1.05)):
        bm = bmesh.new()
        n = 40
        ring_ = [((.135 * g) * math.cos(t), -.035 + (.205 * g) * math.sin(t)) for t in (2 * math.pi * k / n for k in range(n))]
        lo, hi = ([bm.verts.new((x + px, py, zz)) for px, py in ring_] for zz in (z - h / 2, z + h / 2))
        for k in range(n):
            bm.faces.new((lo[k], lo[(k + 1) % n], hi[(k + 1) % n], hi[k]))
        bm.faces.new(lo), bm.faces.new(hi)
        add(part, bm, mat, .006)

# ---------------------------------------------------------------- cape: plain black outside, space blue inside
def cape(mat, off):
    bm = bmesh.new()
    n, m = 25, 13
    rows = []
    for j in range(m):
        t = j / (m - 1)
        row = []
        for i in range(n):
            u = i / (n - 1) * 2 - 1
            w = .235 + .20 * t ** .8
            fold = .022 * t * math.sin(u * 11)
            y = .165 + .115 * t + .04 * math.sin(math.pi * min(1, t * 1.6)) - .20 * abs(u) ** 2.6 * (1 - .35 * t) + fold
            row.append(bm.verts.new((u * w, y + off, .815 - .545 * t - .02 * t * abs(u))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(n - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    add("Cape", bm, mat, solid=.007)


cape(CAPE, .10)
cape(LINING, .092)

# ---------------------------------------------------------------- joints and export
JOINT = {"Body": (0, 0, 0.36), "Head": (0, 0, 0.86), "Face": (0, 0, 0.86), "Ring": tuple(HC + Vector((0, 0, .03))),
         "ArmL": (0.27, 0, 0.75), "ArmR": (-0.27, 0, 0.75), "LegL": (0.135, 0, 0.34), "LegR": (-0.135, 0, 0.34), "Cape": (0, 0.15, 0.815)}
PARENT = {"Head": "Body", "ArmL": "Body", "ArmR": "Body", "Cape": "Body", "Face": "Head", "Ring": "Head"}
root = bpy.data.objects.new("Mascot", None)
bpy.context.collection.objects.link(root)
done = {}
for name, obs in parts.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(obs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    j = Vector(JOINT[name])
    o.data.transform(Matrix.Translation(-j))
    o.name = o.data.name = name
    done[name] = o
for name, o in done.items():
    up = PARENT.get(name)
    o.parent = done[up] if up else root
    o.location = Vector(JOINT[name]) - Vector(JOINT[up] if up else (0, 0, 0))

print("triangles", sum(len(p.vertices) - 2 for o in done.values() for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, "../public/world/mascot.glb"), export_format="GLB",
                          export_apply=True, export_texcoords=True, export_animations=False)

if "--preview" in sys.argv:
    addon_utils.enable("cycles")
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1100, 720
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.9, 0.92, 1, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.75
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.data.materials.append(material("Floor", (225, 225, 228), 0.9))
    for loc, e, s in (((-2.5, -3, 4), 260, 2), ((3, 1, 3), 200, 1.5)):
        bpy.ops.object.light_add(type="AREA", location=loc)
        l = bpy.context.object
        l.data.energy, l.data.size = e, s
        l.rotation_euler = (Vector((0, 0, 0.9)) - l.location).to_track_quat("-Z", "Y").to_euler()
    # a second copy, from behind
    for o in [root] + list(done.values()):
        c = o.copy()
        bpy.context.collection.objects.link(c)
        o["twin"] = c.name
    for o in [root] + list(done.values()):
        c = bpy.data.objects[o["twin"]]
        if o.parent:
            c.parent = bpy.data.objects[o.parent["twin"]]
        else:
            c.location, c.rotation_euler = (1.35, 0.3, 0), (0, 0, math.radians(150))
    root.rotation_euler = (0, 0, math.radians(-18))
    root.location = (-0.45, 0, 0)
    bpy.ops.object.camera_add(location=(0.35, -5.6, 1.5))
    cam = bpy.context.object
    cam.data.lens = 58
    cam.rotation_euler = (Vector((0.35, 0, 0.98)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sc.render.filepath = os.path.abspath(sys.argv[sys.argv.index("--preview") + 1])
    bpy.ops.render.render(write_still=True)
