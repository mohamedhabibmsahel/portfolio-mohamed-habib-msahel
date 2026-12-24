"""Builds everything that moves apart from the mascot -> ../public/world/props.glb

Each prop is one object at the origin, facing +X, with its light left to the
browser. A child called <Name>Glow holds the parts that shine.
"""
from kit import *  # noqa: F403
from kit import C, Matrix, OUT, arg, blobs, bmesh, box, bpy, car, cyl, dome, encode, export, finish, light, math, mat4, put, random, ring, rod, text  # noqa: F401
import json
import kit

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


prop("Truck", lambda a, g: car("truck", "red", None, a, g))
prop("Taxi", lambda a, g: car("taxi", "yellow", None, a, g))
prop("Car", lambda a, g: car("car", "teal", None, a, g))


def boat(a, g):
    bm = bmesh.new()  # hull: cross sections from stern to bow
    rows = []
    for k in range(9):
        t = k / 8
        w = 1.0 * (1 - max(0, t - .45) ** 2 * 3.2) * (.86 + .14 * min(1, t * 4))
        up = .62 + .55 * max(0, t - .4) ** 1.5 * 2
        rows.append([bm.verts.new((-2.6 + 5.4 * t, s * w * m, z)) for s, m, z in
                     ((-1, 1, up), (-1, .8, .1), (0, 0, -.25), (1, .8, .1), (1, 1, up))])
    for p, q in zip(rows, rows[1:]):
        for i in range(4):
            bm.faces.new((p[i], p[i + 1], q[i + 1], q[i]))
    bm.faces.new(rows[0])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    put(bm, "blue", a)
    for p in range(8):  # gunwale and stripe
        t0, t1 = p / 8, (p + 1) / 8
        f = lambda t: (-2.6 + 5.4 * t, 1.0 * (1 - max(0, t - .45) ** 2 * 3.2) * (.86 + .14 * min(1, t * 4)), .62 + .55 * max(0, t - .4) ** 1.5 * 2)
        for s in (-1, 1):
            x0, y0, z0 = f(t0)
            x1, y1, z1 = f(t1)
            rod("paper", (x0, s * y0, z0), (x1, s * y1, z1), .07, 5, None, a)
            rod("red", (x0, s * y0 * .97, z0 - .18), (x1, s * y1 * .97, z1 - .18), .04, 4, None, a)
    box("plank", -.3, 0, .32, 4.0, 1.5, .06, to=a)
    for x in (-1.6, .9):
        box("wood", x, 0, .58, .34, 1.7, .07, to=a, bottom=True)
    box("white", -.6, 0, .4, 1.1, 1.0, 1.05, bevel=.06, to=a)
    box("coral", -.6, 0, 1.45, 1.35, 1.25, .09, bevel=.03, to=a)
    box("glass", -.6, 0, .95, 1.13, .7, .32, to=a)
    box("glass", -.6, 0, .95, .7, 1.03, .32, to=a)
    cyl("wood", .6, 0, .4, .05, 2.5, seg=6, to=a)
    rod("dark", (.6, 0, 2.8), (2.6, 0, 1.4), .012, 3, None, a)
    dome("lit", .6, 0, 2.95, .12, half=False, seg=8, to=g)
    for k in range(3):
        dome("orange", -2.0 + k * .25, .4 - k * .3, .5, .16, half=False, seg=8, to=a)


prop("Boat", boat)


def sail(a, g):
    box("paper", 0, 0, 0, 4.6, 1.3, .6, bevel=.28, bottom=True, to=a)
    box("plank", 0, 0, .56, 4.0, .9, .08, to=a)
    cyl("wood", .3, 0, .5, .06, 6.2, seg=6, to=a)
    for pts, c in ((((.15, 0, 1.2), (-2.2, .25, 1.35), (.15, 0, 6.3)), "paper"), (((.5, 0, 1.1), (2.3, .2, .9), (.4, 0, 5.8)), "coral")):
        bm = bmesh.new()
        bm.faces.new([bm.verts.new(p) for p in pts])
        put(bm, c, a)
    dome("lit", .3, 0, 6.8, .1, half=False, seg=6, to=g)


prop("Sail", sail)


def gull(a, g):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.2)
    bm.transform(Matrix.Diagonal((2.1, .8, .75, 1)))
    put(bm, "paper", a)
    dome("paper", .42, 0, .1, .13, half=False, seg=8, to=a)
    cyl("orange", .52, 0, .08, .04, .16, .005, 5, rot=(0, 90, 0), to=a)
    for s in (-1, 1):
        dome("dark", .49, s * .09, .14, .022, half=False, seg=6, to=a)
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in ((-.3, 0, 0), (-.68, .16, .02), (-.68, -.16, .02))])
    put(bm, "stone", a)


body = prop("Gull", gull)


def wing(s):
    def build(a, g):
        for (pts, c) in ((((.14, 0, 0), (.16, s * .5, .07), (-.12, s * .52, .06), (-.16, 0, 0)), "paper"),
                         (((.16, s * .5, .07), (-.04, s * .98, .0), (-.12, s * .52, .06)), "stone"),
                         (((-.04, s * .98, 0), (-.1, s * 1.1, -.02), (-.12, s * .8, .025)), "dark")):
            bm = bmesh.new()
            bm.faces.new([bm.verts.new(p) for p in pts])
            put(bm, c, a)
    return build


prop("WingL", wing(1), body, (0, .08, .06))
prop("WingR", wing(-1), body, (0, -.08, .06))


def cat(a, g):
    for p, r, s in (((-.08, 0, .2), .2, (1.0, .82, 1.05)), ((.03, 0, .33), .15, (.9, .85, 1.25)), ((.09, 0, .56), .145, (1, 1.02, .88))):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=mat4(p, scale=s))
        put(bm, "fur", a)
    dome("paper", .13, 0, .3, .09, half=False, seg=8, to=a)
    dome("paper", .2, 0, .52, .055, half=False, seg=8, to=a)
    dome("pink", .25, 0, .535, .016, half=False, seg=6, to=a)
    for s in (-1, 1):
        cyl("fur", .06, s * .085, .64, .055, .13, .005, 4, rot=(s * -12, 0, 0), to=a)
        dome("dark", .205, s * .055, .585, .022, half=False, seg=6, to=a)
        rod("fur", (.12, s * .07, .28), (.16, s * .07, .02), .042, 6, None, a)
        dome("paper", .18, s * .07, .03, .05, half=False, seg=6, to=a)
        dome("fur", -.06, s * .15, .1, .11, half=False, seg=8, to=a)
    for k in range(3):
        rod("trunk", (-.2 + k * .07, -.08, .36 + k * .01), (-.2 + k * .07, .08, .36 + k * .01), .02, 4, None, a)


c = prop("Cat", cat)


def tail(a, g):
    pts = [(0, 0, 0), (-.16, 0, .02), (-.27, 0, .1), (-.3, 0, .24), (-.25, 0, .36)]
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        rod("fur" if i < 3 else "paper", p, q, .042 - i * .004, 6, None, a)


prop("CatTail", tail, c, (-.22, 0, .1))


def crate(a, g):
    box("plank2", 0, 0, -.44, .88, .88, .88, bottom=True, to=a)
    for s in (-1, 1):
        for z in (-.5, .34):
            box("plank", 0, s * .45, z, 1.0, .1, .16, bottom=True, to=a)
            box("plank", s * .45, 0, z, .1, .8, .16, bottom=True, to=a)
        for t in (-1, 1):
            box("plank", s * .43, t * .43, -.34, .14, .14, .7, to=a)
        rod("plank", (-.38, s * .46, -.34), (.38, s * .46, .34), .05, 4, None, a)
        rod("plank", (s * .46, -.38, -.34), (s * .46, .38, .34), .05, 4, None, a)


prop("Crate", crate)


def barrel(a, g):
    n = 14
    for k in range(6):
        r = lambda t: .36 + .1 * math.sin(math.pi * t)
        cyl("wood" if k % 2 else "plank", 0, 0, -.6 + k * .2, r(k / 6), .2, r((k + 1) / 6), n, caps=k in (0, 5), to=a)
    for z in (-.42, 0, .42):
        ring("dark", 0, 0, z, .455 if z == 0 else .425, .028, rot=(0, 0, 0), to=a)


prop("Barrel", barrel)


def ball(a, g):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=.42)
    ico = bmesh.new()
    bmesh.ops.create_icosphere(ico, subdivisions=1, radius=1)
    tips = [v.co.normalized() for v in ico.verts]
    ico.free()
    dark = [f for f in bm.faces if max(f.calc_center_median().normalized().dot(t) for t in tips) > .955]
    two = bm.copy()
    keep = {f.index for f in dark}
    bmesh.ops.delete(bm, geom=dark, context="FACES_ONLY")
    two.faces.ensure_lookup_table()
    bmesh.ops.delete(two, geom=[f for f in two.faces if f.index not in keep], context="FACES")
    put(bm, "paper", a)
    put(two, "navy", a)


prop("Ball", ball)


def cone(a, g):
    box("dark", 0, 0, -.4, .6, .6, .06, bottom=True, to=a)
    for k, (z, r0, r1, col) in enumerate(((-.34, .23, .16, "orange"), (-.06, .16, .115, "paper"), (.12, .115, .04, "orange"))):
        cyl(col, 0, 0, z, r0, (.28, .18, .28)[k], r1, 12, to=a)


prop("Cone", cone)


def token(a, g):
    ring("lit", 0, 0, 0, .62, .07, rot=(90, 0, 0), to=g)
    cyl("navy", 0, .05, 0, .58, .1, seg=28, rot=(90, 0, 0), to=a)


prop("Token", token)

# the name: one object per letter, standing in the square
letters = []
for word, y, size in (("MOHAMED HABIB", -20.2, 2.7), ("MSAHEL", -23.4, 2.7)):
    cu = bpy.data.curves.new("w", "FONT")
    cu.font = bpy.data.fonts.load(kit.FONT, check_existing=True)
    cu.size = size
    widths = []
    for ch in word:
        cu.body = ch
        ob = bpy.data.objects.new("w", cu)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.update()
        widths.append(ob.dimensions.x if ch != " " else size * .3)
        bpy.data.objects.remove(ob)
    gap = size * .07
    x = -(sum(widths) + gap * (len(word) - 1)) / 2
    for i, (ch, w) in enumerate(zip(word, widths)):
        if ch != " ":
            name = f"Letter{len(letters)}"

            def glyph(a, g, ch=ch, size=size):
                bm = bmesh.new()
                bm.loops.layers.float_color.new("Color")
                text(ch, "blue" if len(letters) % 2 else "coral", 0, 0, 0, size, None, .36, bm)
                vs = [v.co for v in bm.verts]
                mid = [(min(v[k] for v in vs) + max(v[k] for v in vs)) / 2 for k in range(3)]
                glyph.half = [(max(v[k] for v in vs) - min(v[k] for v in vs)) / 2 for k in range(3)]
                bm.transform(Matrix.Translation([-m for m in mid]))
                me = bpy.data.meshes.new("g")
                bm.to_mesh(me)
                a.from_mesh(me)

            prop(name, glyph)
            hx, hy, hz = glyph.half
            letters.append(dict(node=name, at=[round(x + w / 2, 2), round(hz + .1, 2), round(-y, 2)], half=[round(hx, 2), round(hz, 2), round(hy, 2)]))
        x += w + gap

json.dump(letters, open(os.path.join(kit.HERE, "../src/world/letters.json"), "w"), separators=(",", ":"))
for o in made:
    encode(o)
if "--preview" in sys.argv:
    import addon_utils
    addon_utils.enable("cycles")
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 16
    sc.view_settings.view_transform = "Standard"
    for i, o in enumerate(o for o in made if not o.parent):
        o.location = ((i % 8) * 5.5 - 19, (i // 8) * -6, 0)
        if o.name in ("Gull", "Cat", "Token", "Ball", "Cone", "Barrel", "Crate"):
            o.scale = (2.6,) * 3
        o.rotation_euler = (0, 0, math.radians(-50 if "Letter" not in o.name else 0))
    bpy.ops.object.light_add(type="SUN", rotation=(.8, .2, .6))
    bpy.context.object.data.energy = 3
    sc.world = bpy.data.worlds.new("w")
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (.5, .55, .7, 1)
    bpy.ops.object.camera_add(location=(0, -40, 30), rotation=(math.radians(52), 0, 0))
    bpy.context.object.data.lens = 38
    sc.camera = bpy.context.object
    sc.render.resolution_x, sc.render.resolution_y = 1400, 800
    sc.render.filepath = os.path.abspath(arg("--preview", ""))
    bpy.ops.render.render(write_still=True)
    sys.exit()
export(made, "props.glb")
print("props", len(made), sum(len(p.vertices) - 2 for o in made for p in o.data.polygons))
