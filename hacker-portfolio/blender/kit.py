"""Shared modelling helpers for city.py and props.py.

Every shape is a flat-coloured mesh. Big surfaces go to `solid`, which gets a
light map; small ones (anything whose largest face is under DETAIL square metres)
go to `detail`, which gets its light baked per corner; `light` holds what glows.
"""
import math
import os
import random
import sys

import bpy  # first: it puts Blender's other modules on the path
import addon_utils
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../public/world")
FONT = os.environ.get("CITY_FONT", "/usr/share/fonts/opentype/inter/Inter-Black.otf")
arg = lambda k, d: type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

C = {k: tuple(int(v[i:i + 2], 16) / 255 for i in (0, 2, 4)) for k, v in dict(
    white="F6EEE3", cream="EBD9BE", stone="C9B193", sand="E6C795", path="D9B98C", rock="A98567", blue="1F6FB5",
    navy="1D3557", glass="2B4A6B", terra="C8623F", coral="E8705A", teal="2F9C95", yellow="F2B441", plum="7A4B7D",
    green="4E8B57", leaf="3F7D54", trunk="8A6244", metal="54565F", dark="26272E", red="D8342C", paper="FBF7EF",
    wood="A8713F", asphalt="55505C", kerb="E9DFD0", pave="E6CFB0", walk="D8BC95", dune="E8C894", plank="B07D4F", plank2="9C6B42",
    pink="D93A86", rose="F06AA6", olive="7F8F4E", cactus="5E9A5B", orange="F08A24", straw="E3C27A", sky="7FC4E8", skin="C98B5E",
    fur="E39A4B", lit="FFD58A", glow="FF4A3A", cyan="8CE3F0",
    moon="A9A3BA", moon2="8B85A0", crag="6F6985", hull="F1F0F4", hull2="C9CBD8", panel="565B78", deck="8187A3", amber="FF9D2E", neon="4FE3FF", violet="B06CFF",
    magenta="FF5FC8", solar="27408F",
    oak="9A6238", felt="2C3350", alu="C9CCD6", black="1B1D26", kraft="C99A66", tape="E9D3A6", ink="23294A", cookie="C98A45", foam="E9D6BC", coffee="4A2A1B",
    marble="EADFC8", marble2="CDBF9F", algae="6E9A6B", seabed="E9D6A6", slabs="D9CBAA", tentacle="FF8FB4", sponge="F6A03C", brain="C95FA0", wreck="7A5537", wreck2="5E4029", bronze="5FA08E",
    lime="9BD15A", screen="1C3C7A", duck="F7C531").items()}
lin = lambda c: tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04 else x / 12.92 for x in c) + (1.0,)

# Surface patterns the browser draws, carried in the colour's alpha channel.
PATTERN = dict(pave=.2, walk=.3, asphalt=.4, dune=.5, sand=.5, plank=.6, plank2=.6, moon=.7, moon2=.7, deck=.8, oak=.9, felt=.1, seabed=.5, slabs=.3, wreck=.6)
DETAIL = 1.6

wild = [0]  # set to 1 around things that grow: the browser can sink them into the ground
solid, detail, light = bmesh.new(), bmesh.new(), bmesh.new()
detail.loops.layers.uv.new("Sway")
for m in (solid, detail, light):
    m.loops.layers.float_color.new("Color")
boxes, places = [], []
three = lambda x, y, z: [round(x, 2), round(z, 2), round(-y, 2)]


def put(bm, color, to=None, sway=None):
    """Adds a finished piece to the town. `sway` maps a point to 0..1, how much
    the wind moves it."""
    if to is None:
        big = max((f.calc_area() for f in bm.faces), default=0)
        to = solid if big > DETAIL and not sway else detail
    layer = bm.loops.layers.float_color.get("Color") or bm.loops.layers.float_color.new("Color")
    uv = bm.loops.layers.uv.new("Sway") if to is detail else None
    c = lin(C[color])[:3] + (PATTERN.get(color, 1.0),)
    for f in bm.faces:
        for l in f.loops:
            l[layer] = c
            if uv:
                l[uv].uv = (min(1, max(0, sway(l.vert.co))) if sway else 0, wild[0])
    me = bpy.data.meshes.new("t")
    bm.to_mesh(me)
    bm.free()
    to.from_mesh(me)
    bpy.data.meshes.remove(me)


def mat4(loc, rot=(0, 0, 0), scale=(1, 1, 1)):
    return Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))


def box(color, x, y, z, w, d, h, rz=0, bevel=0.0, base=None, to=None, hit=False, rot=None, bottom=False, sway=None):
    """Box standing on z. `base` is an outer transform (a building's own frame)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    if not bottom:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9], context="FACES_ONLY")
    bm.transform(Matrix.Diagonal((w, d, h, 1)))
    if bevel:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2], offset=bevel, segments=1, affect="EDGES")
    M = (base or Matrix()) @ mat4((x, y, z + h / 2), rot or (0, 0, rz))
    bm.transform(M)
    if hit:
        block([v.co for v in bm.verts])
    put(bm, color, to, sway)


def block(pts):
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    boxes.append([round(v, 2) for v in (lo[0], lo[2], -hi[1], hi[0], hi[2], -lo[1])])


def cyl(color, x, y, z, r, h, r2=None, seg=16, base=None, rot=(0, 0, 0), to=None, caps=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bm.transform((base or Matrix()) @ mat4((x, y, z), rot) @ Matrix.Translation((0, 0, h / 2)))
    put(bm, color, to)


def dome(color, x, y, z, r, base=None, squash=1.0, seg=16, half=True, to=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2), radius=r)
    if half:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1),
                               clear_outer=True)
    bm.transform((base or Matrix()) @ mat4((x, y, z), scale=(1, 1, squash)))
    put(bm, color, to)


def ring(color, x, y, z, r, t, base=None, rot=(90, 0, 0), to=None):
    bm = bmesh.new()
    n, m = 24 if r > .4 else 12, 8 if t > .06 else 4
    g = [[bm.verts.new(((r + t * math.cos(b)) * math.cos(a), (r + t * math.cos(b)) * math.sin(a), t * math.sin(b)))
          for b in (2 * math.pi * j / m for j in range(m))] for a in (2 * math.pi * i / n for i in range(n))]
    for i in range(n):
        for j in range(m):
            bm.faces.new((g[i][j], g[(i + 1) % n][j], g[(i + 1) % n][(j + 1) % m], g[i][(j + 1) % m]))
    bm.transform((base or Matrix()) @ mat4((x, y, z), rot))
    put(bm, color, to)


def text(s, color, x, y, z, size, base=None, depth=0.12, to=None, width=None):
    """Upright text, centred on x, readable from -Y."""
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.extrude, cu.align_x, cu.resolution_u = s, size, depth, "CENTER", 2
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    ob = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new()
    bm.from_mesh(me)
    w = ob.dimensions.x
    k = min(1, width / w) if width else 1
    bpy.data.objects.remove(ob)
    bm.transform((base or Matrix()) @ mat4((x, y, z), (90, 0, 0), (k, k, 1)))
    put(bm, color, to)
    return w * k


def annulus(color, r0, r1, z, h=0.0, seg=96, to=None):
    """Flat ring, with an outer and inner wall when it has a height."""
    bm = bmesh.new()
    rows = [(r0, z), (r0, z + h), (r1, z + h), (r1, z)] if h else [(r0, z), (r1, z)]
    v = [[bm.verts.new((r * math.cos(t), r * math.sin(t), zz)) for r, zz in rows] for t in (2 * math.pi * i / seg for i in range(seg))]
    for i in range(seg):
        for j in range(len(rows) - 1):
            bm.faces.new((v[i][j], v[i][j + 1], v[(i + 1) % seg][j + 1], v[(i + 1) % seg][j]))
    if not h:
        for f in bm.faces:
            f.normal_update()
            if f.normal.z < 0:
                f.normal_flip()
    put(bm, color, to or solid)


def blobs(color, x, y, z, r, n=5, base=None, squash=.85, sway=None, to=None):
    """A rounded clump of foliage."""
    bm = bmesh.new()
    for i in range(n):
        a, k = random.uniform(0, 6.28), 0 if i == 0 else random.uniform(.45, .75)
        s = r * (1 if i == 0 else random.uniform(.5, .75))
        bmesh.ops.create_icosphere(bm, subdivisions=2 if s > .85 else 1, radius=s, matrix=Matrix.Translation((math.cos(a) * r * k, math.sin(a) * r * k, random.uniform(-.2, .45) * r * (i > 0))))
    for v in bm.verts:
        v.co = v.co * random.uniform(.94, 1.05)
        v.co.z *= squash
    bm.transform((base or Matrix()) @ mat4((x, y, z)))
    put(bm, color, to or detail, sway)


def leaves(color, at, n, size, spread, sway=.3):
    """Folded two-triangle leaves scattered round each point of `at`."""
    bm = bmesh.new()
    for c in at:
        for _ in range(n):
            d = Vector([random.gauss(0, 1) for _ in range(3)]).normalized()
            s = size * random.uniform(.7, 1.3)
            M = Matrix.Translation(Vector(c) + d * spread * random.uniform(.25, 1)) @ (d + Vector((0, 0, .5))).to_track_quat("X", "Z").to_matrix().to_4x4() @ Matrix.Rotation(random.uniform(-1, 1), 4, "X")
            v = [bm.verts.new(M @ Vector(p)) for p in ((0, 0, 0), (s * .5, -s * .27, s * .1), (s, 0, 0), (s * .5, s * .27, s * .1))]
            bm.faces.new((v[0], v[1], v[2]))
            bm.faces.new((v[0], v[2], v[3]))
    put(bm, color, detail, lambda p: sway)


def rod(color, p, q, r=.03, seg=5, base=None, to=None, sway=None):
    p, q = Vector(p), Vector(q)
    d = q - p
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=r, radius2=r, depth=d.length)
    bm.transform((base or Matrix()) @ Matrix.Translation((p + q) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
    put(bm, color, to or detail, sway)


def car(kind, color, base=None, to=None, glow=None):
    """A small vehicle facing +X: 'car', 'taxi' or 'truck'."""
    b = base or Matrix()
    g = glow or light
    if kind == "truck":
        box(color, -.75, 0, .75, 3.6, 2.0, 2.2, base=b, bevel=.08, bottom=True, to=to)
        box("paper", -.75, 0, 1.5, 3.62, 2.03, .3, base=b, to=to)
        box("paper", 1.75, 0, .6, 1.3, 1.9, 1.6, base=b, bevel=.18, bottom=True, to=to)
        box("glass", 2.14, 0, 1.35, .56, 1.6, .62, base=b, bevel=.06, to=to)
        box("glass", 1.8, 0, 1.4, .7, 1.93, .5, base=b, to=to)
        box("dark", .3, 0, .5, 5.0, 1.7, .25, base=b, to=to, bottom=True)
        text("LIVRAISON", "paper", -.75, -1.03, 2.05, .5, b, .01, to)
        text("LIVRAISON", "paper", .75, -1.03, 2.05, .5, b @ mat4((0, 0, 0), (0, 0, 180)), .01, to)
        axles, front, wide, wheel = (-1.7, 1.7), 2.42, .7, .46
    else:
        box(color, 0, 0, .36, 3.7, 1.7, .62, base=b, bevel=.16, bottom=True, to=to)
        box("glass", -.2, 0, .95, 1.9, 1.46, .56, base=b, bevel=.2, to=to)
        box(color, -.2, 0, 1.44, 1.5, 1.4, .1, base=b, bevel=.04, to=to)
        for x in (-.95, .1, .72):
            box(color, x, 0, .95, .1, 1.5, .5, base=b, to=to)
        for s in (-1, 1):
            box("dark", 1.88 * s, 0, .4, .1, 1.5, .2, base=b, bevel=.03, to=to)
            box("dark", .75, .9 * s, 1.0, .12, .2, .14, base=b, to=to)
        if kind == "taxi":
            box("lit", -.2, 0, 1.54, .3, .7, .22, base=b, to=g)
        axles, front, wide, wheel = (-1.15, 1.15), 1.86, .55, .36
    for s in (-1, 1):
        dome("lit", front, wide * s, .72, .15, b, half=False, seg=8, to=g)
        box("glow", -front - (.14 if kind == "truck" else 0), wide * s, .64, .05, .28, .16, base=b, to=g)
        for x in axles:
            side = .84 if kind != "truck" else .95
            cyl("dark", x, side * s + .11, wheel, wheel, .22, base=b, rot=(90, 0, 0), seg=14, to=to)
            cyl("stone", x, side * s + (.12 if s > 0 else -.12) + (0 if s < 0 else .012), wheel, wheel * .5, .014, base=b, rot=(90, 0, 0), seg=10, to=to)


def faces(w, d):
    """The four walls as frames whose -Y points outwards, with their width."""
    return [(mat4((0, -d / 2, 0)), w), (mat4((w / 2, 0, 0), (0, 0, 90)), d),
            (mat4((0, d / 2, 0), (0, 0, 180)), w), (mat4((-w / 2, 0, 0), (0, 0, -90)), d)]


late = []  # solid things that must not change where the planting goes


def pillar(x, y, r, z0, z1, base=None):
    """A round thing, as a few boxes that stay inside it."""
    x, y, _ = (base or Matrix()) @ Vector((x, y, 0))
    n = 5 if r > 1.5 else 2 if r > .6 else 1
    for k in range(n):
        a = math.pi / 2 * (k + 1) / (n + 1)
        late.append([(x - r * math.cos(a), y - r * math.sin(a), z0), (x + r * math.cos(a), y + r * math.sin(a), z1)])


def slab(base, x, y, w, d, z0, z1):
    late.append([(base or Matrix()) @ Vector((x + s * w / 2, y + t * d / 2, z)) for s in (-1, 1) for t in (-1, 1) for z in (z0, z1)])


def wide(base, x, y, w, d, z0, z1):
    """A long thing at any angle, as small boxes that stay close to it."""
    n, m = max(1, round(w / .45)), max(1, round(d / .45))
    u, v = w / n / 2, d / m / 2
    for k in range(n):
        for j in range(m):
            c = (base or Matrix()) @ Vector((x + (2 * k + 1 - n) * u, y + (2 * j + 1 - m) * v, 0))
            late.append([(c.x + s * u, c.y + t * v, z) for s in (-1, 1) for t in (-1, 1) for z in (z0, z1)])


def signboard(b, lw, ld, h, sign):
    """A lit name on the front edge of a roof, readable from both sides."""
    if not sign:
        return
    z = h + 1.5
    L = min(lw - 0.8, len(sign) * 1.0 + 1.2)
    box("dark", 0, -ld / 2 + 0.25, z - 0.25, L, 0.18, 1.7, base=b, bevel=0.03, bottom=True, hit=True)
    for s in (-1, 1):
        box("metal", s * (L / 2 - .5), -ld / 2 + 0.25, h + .5, 0.14, 0.14, 0.9, base=b)
        rod("metal", (s * (L / 2 - .5), -ld / 2 + .3, z + .8), (s * (L / 2 - .5), -ld / 2 + 1.3, h + .05), .04, 4, b)
        slab(b, s * (L / 2 - .5), -ld / 2 + .7, .1, .9, h, h + 1.6)
    for t in (-.12, .12):  # a line of light around the board
        box("lit", 0, -ld / 2 + .25 + t, z - .27, L - .1, .03, .06, base=b, to=light)
    text(sign, "lit", 0, -ld / 2 + 0.14, z + 0.13, 1.25, b, 0.03, light, L - 0.6)
    text(sign, "lit", 0, ld / 2 - 0.36, z + 0.13, 1.25, b @ mat4((0, 0, 0), (0, 0, 180)), 0.03, light, L - 0.6)


def landing(id, b, x, y, w, d, lw, ld, h, turn, icon):
    """What the game needs on every roof: a mast with a glowing ring, a place to land, and a board for the app's icon."""
    # grapple mast with a glowing ring, back left corner
    mx, my = -lw / 2 + 1.1, ld / 2 - 1.1
    cyl("metal", mx, my, h, 0.28, 0.25, base=b)
    cyl("metal", mx, my, h, 0.1, 4.6, base=b, seg=8)
    pillar(mx, my, .3, h, h + .25, b)
    pillar(mx, my, .14, h, h + 5.95, b)
    pillar(mx, my, .5, h, h + 2.4, b)
    for a in (0, 120, 240):
        rod("dark", (mx, my, h + 3.6), (mx + .8 * math.cos(math.radians(a)), my + .8 * math.sin(math.radians(a)), h + .06), .02, 4, b)
    ring("dark", mx, my, h + 5.2, 0.62, 0.05, base=b, rot=(90, 0, 0))
    ring("glow", mx, my, h + 5.2, 0.62, 0.11, base=b, rot=(90, 0, 0), to=light)
    R = b @ Vector((mx, my, h + 5.2))
    P = b @ Vector((0.6, -ld * 0.12, h))
    p = dict(id=id, land=three(*P), ring=three(*R), center=three(x, y, h), half=[w / 2, d / 2], turn=turn)
    if icon:
        # board for the app icon; the picture itself is applied in the browser
        ix, iy = lw / 2 - 1.9, ld / 2 - 0.9
        box("dark", ix, iy, h + 0.9, 2.7, 0.2, 2.7, base=b, bevel=0.05, bottom=True)
        box("metal", ix, iy, h, 0.2, 0.2, 1.0, base=b)
        block([b @ Vector((ix + s * 1.3, iy + t * .1, h + u)) for s in (-1, 1) for t in (-1, 1) for u in (0, 3.6)])
        p["icon"] = dict(at=three(*(b @ Vector((ix, iy - 0.12, h + 2.25)))), size=2.4)
    return p


def finish(bm, name, emit=0):
    """Turns collected geometry into an object with a vertex-colour material."""
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.color_attributes.active_color = me.color_attributes["Color"]
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    a = nt.nodes.new("ShaderNodeVertexColor")
    a.layer_name = "Color"
    p = nt.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value = 1
    p.inputs["Specular IOR Level"].default_value = 0
    nt.links.new(a.outputs[0], p.inputs["Base Color"])
    if emit:
        nt.links.new(a.outputs[0], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = emit
    me.materials.append(m)
    return ob


made = []


def start():
    bm = bmesh.new()
    bm.loops.layers.float_color.new("Color")
    return bm


def prop(name, build, parent=None, at=(0, 0, 0)):
    a, g = start(), start()
    build(a, g)
    ob = finish(a, name)
    ob.location = at
    if parent:
        ob.parent = parent
    made.append(ob)
    if g.faces:
        go = finish(g, name + "Glow")
        go.parent = ob
        made.append(go)
    return ob


def encode(ob):
    """Colours leave as square roots, so that 8 bits are enough in the darks."""
    at = ob.data.color_attributes["Color"].data
    a = np.empty(len(at) * 4, np.float32)
    at.foreach_get("color", a)
    a = a.reshape(-1, 4)
    a[:, :3] = np.sqrt(np.clip(a[:, :3], 0, 1))
    at.foreach_set("color", a.ravel())


def export(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), export_format="GLB", use_selection=True, export_apply=True,
                              export_normals=False, export_animations=False, export_vertex_color="ACTIVE", export_materials="NONE")
