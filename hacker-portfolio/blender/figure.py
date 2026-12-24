"""Shared modelling helpers for the mascots: smooth, shaded parts with joints.

A mascot is a set of parts, each its own object whose origin is its joint, so
the site can animate it by rotating nodes. Front is -Y in Blender, +Z when
exported. Every mascot has Body, Head, ArmL, ArmR, LegL and LegR.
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


def export(name, joints, parents):
    """Joins each part, puts its origin on its joint, and writes public/world/<name>.glb."""
    root = bpy.data.objects.new("Mascot", None)
    bpy.context.collection.objects.link(root)
    done = {}
    for key, obs in parts.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in obs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        bpy.ops.object.convert(target="MESH")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if len(obs) > 1:
            bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        j = Vector(joints[key])
        o.data.transform(Matrix.Translation(-j))
        o.name = o.data.name = key
        done[key] = o
    for key, o in done.items():
        up = parents.get(key)
        o.parent = done[up] if up else root
        o.location = Vector(joints[key]) - Vector(joints[up] if up else (0, 0, 0))

    print("triangles", sum(len(p.vertices) - 2 for o in done.values() for p in o.data.polygons))
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, f"../public/world/{name}.glb"), export_format="GLB",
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


def tube(part, mat, pts, radii, seg=16, flat=1.0, steps=6):
    """A smooth, closed tube through `pts`, as thick as `radii` says at each of them."""
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    path = []
    for i in range(1, len(P) - 2):  # Catmull-Rom
        a, b, c, d = P[i - 1:i + 3]
        for k in range(steps):
            t = k / steps
            path.append((.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3),
                         radii[i - 1] + (radii[i] - radii[i - 1]) * (t * t * (3 - 2 * t))))
    path.append((P[-2], radii[-1]))
    bm = bmesh.new()
    rows, side = [], None
    for i, (p, r) in enumerate(path):
        d = (path[min(i + 1, len(path) - 1)][0] - path[max(i - 1, 0)][0]).normalized()
        side = (side - d * side.dot(d)).normalized() if side else d.orthogonal().normalized() if abs(d.x) > .9 else (Vector((1, 0, 0)) - d * d.x).normalized()
        up = d.cross(side)
        rows.append([bm.verts.new(p + (side * math.cos(t) + up * math.sin(t) * flat) * r) for t in (2 * math.pi * k / seg for k in range(seg))])
    for p, q in zip(rows, rows[1:]):
        for k in range(seg):
            bm.faces.new((p[k], p[(k + 1) % seg], q[(k + 1) % seg], q[k]))
    bm.faces.new(rows[0]), bm.faces.new(rows[-1])
    return add(part, bm, mat)


def feather(part, mat, root, tip, width, thick=.02, bend=(0, 0, 0)):
    """A long rounded blade from root to tip, wide along Y."""
    a, b, k = Vector(root), Vector(tip), Vector(bend)
    n = 12
    bm = bmesh.new()
    rows = []
    for i in range(n):
        t = i / (n - 1)
        c = a.lerp(b, t) + k * math.sin(math.pi * t)
        w = width * (.45 + .55 * math.sin(math.pi * min(1, t * .8 + .12))) * (1 if t < .85 else math.sqrt(max(.004, 1 - ((t - .85) / .15) ** 2)))
        rows.append([bm.verts.new(c + Vector((s * thick * h, w * y, 0))) for s, h, y in ((1, 1, 0), (1, .3, .5), (-1, .3, .5), (-1, 1, 0), (-1, .3, -.5), (1, .3, -.5))])
    for p, q in zip(rows, rows[1:]):
        for j in range(6):
            bm.faces.new((p[j], p[(j + 1) % 6], q[(j + 1) % 6], q[j]))
    bm.faces.new(rows[0]), bm.faces.new(rows[-1])
    return add(part, bm, mat)
