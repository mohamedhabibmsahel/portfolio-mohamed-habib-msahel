"""The end of every map: writes what the game needs to know, then bakes the light.

    --preview p.png            quick render, no bake
    --layout                   only the numbers for the game
    --size 1024 --samples 16   faster, rougher bake
    --lamps                    bakes the lamp map again and nothing else

Light is baked twice, once with only the sun and sky and once with only the
lamps and lit windows, so the browser can fade a whole map from day to night
without computing a shadow. The layout holds places, landing spots, grapple
rings, collision boxes, and the skin of small boxes round everything those miss
(see skin.py), in three.js axes.
"""
import json

from kit import HERE, OUT, Vector, addon_utils, arg, block, boxes, bpy, detail, encode, export, finish, late, light, math, np, os, places, solid, sys
from PIL import Image
from skin import skin


def bake(model, maps, layout, sky_color=(0.46, 0.47, 0.86, 1), sky_power=.62, sun_color=(1.0, 0.66, 0.39), sun_power=4.0, bulbs=(), **facts):
    meshes = [m.copy() for m in (solid, detail, light)]
    city, fine, glow = finish(solid, "City"), finish(detail, "Detail"), finish(light, "Glow", 2.2)
    tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    print("triangles", tris(city), tris(fine), tris(glow), "boxes", len(boxes))
    order = ["home", "librairie-le-bosphore", "bosphore-statistics", "bosphore-dispatching", "le-bosphore-rh", "visites-equipe",
             "zebra-inventory-scanner", "pos-finance-backend", "about", "contact"]
    for p in late:
        block(p)
    wrap = skin(meshes, boxes, facts["radius"], facts.get("half"), facts.pop("moving", ()))
    places.sort(key=lambda p: order.index(p["id"]))
    json.dump(dict(radius=facts.pop("radius"), places=places, **facts, boxes=boxes, skin=wrap),
              open(os.path.join(HERE, f"../src/world/{layout}.json"), "w"), separators=(",", ":"))
    if "--layout" in sys.argv:
        return

    addon_utils.enable("cycles")
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "Standard"
    wd = bpy.data.worlds.new("w")
    sc.world = wd
    sky = wd.node_tree.nodes["Background"]
    sky.inputs[0].default_value = sky_color
    sky.inputs[1].default_value = sky_power
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(58), 0, math.radians(-38)))
    sun = bpy.context.object.data
    sun.energy, sun.angle, sun.color = sun_power, 0.02, sun_color

    if "--preview" in sys.argv:
        sc.cycles.samples = 24
        sc.render.resolution_x, sc.render.resolution_y = 1400, 800
        bpy.ops.object.camera_add(location=(arg("--cx", 60.0), arg("--cy", -92.0), arg("--cz", 58.0)))
        cam = bpy.context.object
        cam.data.lens = arg("--lens", 34.0)
        cam.rotation_euler = (Vector((0, arg("--ty", -2.0), 4)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.camera = cam
        sc.render.filepath = os.path.abspath(arg("--preview", ""))
        bpy.ops.render.render(write_still=True)
        sys.exit()

    lit = []  # lamps too strong to leave to what glows: (place, watts, size)
    for at, watts, r in bulbs:
        bpy.ops.object.light_add(type="POINT", location=at)
        b = bpy.context.object.data
        b.energy, b.shadow_soft_size, b.color = 0, r, (1.0, .84, .62)
        lit.append((b, watts))

    size = arg("--size", 2048)
    SCALE = 2.6  # brightest value kept; the browser multiplies it back

    def only(ob):
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob

    only(city)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=1.2 / size, margin_method="FRACTION", scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    img = bpy.data.images.new("light", size, size, float_buffer=True, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    nt = city.data.materials[0].node_tree
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    nt.nodes.active = node
    fine.data.color_attributes.new("Light", "FLOAT_COLOR", "CORNER")
    fine.data.color_attributes.active_color = fine.data.color_attributes["Light"]
    bk = sc.render.bake
    bk.use_pass_direct = bk.use_pass_indirect = True
    bk.use_pass_color = False
    bk.margin = 4
    
    corner = {}
    glowing = glow.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    again = "--lamps" in sys.argv  # redo only the lamp map of an unchanged town
    for name, day in ((maps[0], 1), (maps[1], 0)):
        if again and day:
            continue
        if not day:  # small, dim sources need samples more than they need pixels
            size //= 2
            img.scale(size, size)
        sun.energy, sky.inputs[1].default_value, glowing.default_value = (sun_power, sky_power, 0) if day else (0, 0, 9)
        for b, watts in lit:
            b.energy = 0 if day else watts
        only(city)
        sc.cycles.samples = arg("--samples", 64) * (1 if day else 4)
        bk.target = "IMAGE_TEXTURES"
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
        px = np.empty(size * size * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        rgb = np.clip(px.reshape(size, size, 4)[::-1, :, :3] / SCALE, 0, 1)
        srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - 0.055)
        pic = Image.fromarray((srgb * 255 + 0.5).astype(np.uint8))
        pic.save(os.path.join(OUT, name + ".webp"), quality=84, method=6)
        if again:
            sys.exit()
        only(fine)
        sc.cycles.samples = arg("--samples", 64) * 4
        bk.target = "VERTEX_COLORS"
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
        at = fine.data.color_attributes["Light"].data
        a = np.empty(len(at) * 4, np.float32)
        at.foreach_get("color", a)
        corner[name] = a.reshape(-1, 4)[:, :3].copy()
        print("baked", name, corner[name].mean())
    nt.nodes.remove(node)
    # small things carry colour times dusk light, and the lamplight in alpha
    at = fine.data.color_attributes["Color"].data
    a = np.empty(len(at) * 4, np.float32)
    at.foreach_get("color", a)
    a = a.reshape(-1, 4)
    a[:, :3] *= corner[maps[0]] / SCALE
    a[:, 3] = np.clip(corner[maps[1]].max(axis=1) / SCALE, 0, 1) ** .5
    at.foreach_set("color", a.ravel())
    fine.data.color_attributes.remove(fine.data.color_attributes["Light"])
    fine.data.color_attributes.active_color = fine.data.color_attributes["Color"]
    for o in (city, fine, glow):
        encode(o)
    export((city, fine, glow), model + ".glb")
