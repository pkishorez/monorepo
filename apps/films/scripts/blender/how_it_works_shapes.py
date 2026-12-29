"""Shapes shared by the models of "How Connect works". Places are as in the film: x right, y up, z to the viewer."""
import math
import os
import sys

import bpy

sys.path.append(os.path.dirname(__file__))
from toybox import box, colour, finish  # noqa: E402

# The paints of the model town.
CREAM, STONE, SAND = "#e9dcc3", "#cbbda3", "#dcc39a"
ROOF, ROOF_TOO = "#bf5a3c", "#b45236"
SLATE, SLATE_TOO = "#667a7c", "#5b6e71"
OCHRE, BRICK, CLAY = "#d6a046", "#a9604a", "#b57a61"
TEAL, PINE, GLASS = "#2b6462", "#24504e", "#41585a"
WOOD, DARK, OAK = "#7d4d34", "#5a3627", "#b98a5e"
LIGHT = "#ffd894"


def block(size, at, hex_, soft=0.03, part="still", turn=0):
    w, h, d = size
    x, y, z = at
    return box((w, d, h), (x, -z, y), hex_, soft, turn, part)


def prism(points, back, front, hex_, soft=0.03, part="still", holes=(), steps=2):
    """A flat outline of (x, y), thick from `back` to `front`, with other outlines cut out of it."""

    def raw(outline, near, far):
        n = len(outline)
        mesh = bpy.data.meshes.new("prism")
        spots = [(x, -near, y) for x, y in outline] + [(x, -far, y) for x, y in outline]
        faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
        faces += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
        mesh.from_pydata(spots, [], faces)
        thing = bpy.data.objects.new("prism", mesh)
        bpy.context.collection.objects.link(thing)
        bpy.context.view_layer.objects.active = thing
        thing.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        thing.select_set(False)
        return thing

    thing = raw(points, back, front)
    for hole in holes:
        knife = raw(hole, back - 1, front + 1)
        cut = thing.modifiers.new("cut", "BOOLEAN")
        cut.operation, cut.object, cut.solver = "DIFFERENCE", knife, "EXACT"
        bpy.context.view_layer.objects.active = thing
        bpy.ops.object.modifier_apply(modifier="cut")
        bpy.data.objects.remove(knife)
    return finish(thing, hex_, soft, steps, part)


def pane(w, h, x=0, y=0, r=0.4):
    """The outline of a plate with round corners. `y` is its lower edge."""
    r = min(r, w / 2 - 0.001, h / 2 - 0.001)
    corners = [(w / 2 - r, h - r, 0), (-w / 2 + r, h - r, 90), (-w / 2 + r, r, 180), (w / 2 - r, r, 270)]
    return [
        (x + cx + r * math.cos(math.radians(a + i * 11.25)), y + cy + r * math.sin(math.radians(a + i * 11.25)))
        for cx, cy, a in corners
        for i in range(9)
    ]


def grown(points, by):
    """An outline, a little bigger, seen from its middle."""
    xs, ys = [p[0] for p in points], [p[1] for p in points]
    mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    return [(mx + (x - mx) * (w + by * 2) / w, my + (y - my) * (h + by * 2) / h) for x, y in points]


def drum(r, h, at, hex_, soft=0.06, part="still", top=None, facing=False, lean=0):
    """A round slab, a pot or a leg. `facing` turns its flat side to the viewer."""
    x, y, z = at
    middle = (x, -z, y) if facing else (x, -z, y + h / 2)
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r, radius2=r if top is None else top, depth=h, location=middle, rotation=(math.pi / 2 if facing else 0, lean, 0))
    return finish(bpy.context.object, hex_, min(soft, h * 0.45, r * 0.45), part=part)


def ball(r, at, hex_, flat=1, part="still", wide=1):
    x, y, z = at
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=r, location=(x, -z, y))
    thing = bpy.context.object
    thing.scale = (wide, wide, flat)
    return finish(thing, hex_, 0, part=part)


def puffs(balls, hex_, part="still", fine=0.09):
    """Balls of (x, y, z, r) grown into one soft shape."""
    heap = bpy.data.metaballs.new("puffs")
    heap.resolution = heap.render_resolution = fine
    for x, y, z, r in balls:
        one = heap.elements.new()
        one.co, one.radius = (x, -z, y), r * 1.35
    thing = bpy.data.objects.new(f"puffs{len(bpy.data.objects)}x", heap)
    thing["part"] = part
    heap.materials.append(colour(hex_))
    bpy.context.collection.objects.link(thing)
    # One heap at a time, or all of them flow together.
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    bpy.ops.object.convert(target="MESH")
    return finish(bpy.context.object, hex_, 0, part=part)


def tube(points, r, hex_, part="still", thin=None):
    """A soft bent rod through some places, thinner at its end if `thin` says so."""
    curve = bpy.data.curves.new("tube", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = "3D", r, 6, 10
    curve.use_fill_caps = True
    line = curve.splines.new("BEZIER")
    line.bezier_points.add(len(points) - 1)
    for i, (knot, (x, y, z)) in enumerate(zip(line.bezier_points, points)):
        knot.co = (x, -z, y)
        knot.handle_left_type = knot.handle_right_type = "AUTO"
        if thin is not None:
            knot.radius = 1 + (thin - 1) * i / (len(points) - 1)
    thing = bpy.data.objects.new("tube", curve)
    bpy.context.collection.objects.link(thing)
    bpy.ops.object.select_all(action="DESELECT")
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    bpy.ops.object.convert(target="MESH")
    return finish(bpy.context.object, hex_, 0, part=part)


def plank(size, middle, hex_, part="still", tilt=0, along="z", soft=0.02):
    """A board of (wide, thick, long), tilted about its own length, which runs along `along`."""
    x, y, z = middle
    w, h, d = size
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -z, y))
    thing = bpy.context.object
    thing.scale = (w, d, h) if along == "z" else (d, w, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    thing.rotation_euler = (0, tilt, 0) if along == "z" else (tilt, 0, 0)
    return finish(thing, hex_, soft, 2, part)


def boards(half, eave, ridge, at, long, tones, part="still", along="z", rows=8, over=0.35, thick=0.09):
    """A roof of boards, each lying over the next. `at` is the middle below its ridge, `long` how far it goes."""
    lean = math.atan2(ridge - eave, half)
    step = (math.hypot(half, ridge - eave) + over) / rows
    x, y, z = at
    for side in (-1, 1):
        for i in range(rows):
            down = (i + 0.5) * step
            out, low = side * down * math.cos(lean), y + ridge - down * math.sin(lean) + 0.05
            middle = (x + out, low, z) if along == "z" else (x, low, z + out)
            plank((step + 0.09, thick, long), middle, tones[(i * 3 + (side > 0)) % len(tones)], part, side * (lean - 0.055), along)
    size = (0.24, 0.13, long + 0.04) if along == "z" else (long + 0.04, 0.13, 0.24)
    block(size, (x, y + ridge + 0.03, z), tones[-1], 0.05, part)


def gable(half, eave, ridge, foot, left=0.0, y=0.0):
    return [(left - half, y + foot), (left - half, y + eave), (left, y + ridge), (left + half, y + eave), (left + half, y + foot)]


def sash(w, h, x, y, z, part="still", lit="light", trim=CREAM, sill=True, turned=False):
    """A window with a frame, one bar each way and a sill. `turned` puts it on the right side of a house."""
    def lay(size, at, hex_, soft, name):
        (sw, sh, sd), (ax, ay, az) = size, at
        if turned:
            block((sd, sh, sw), (z + az, ay, -(x + ax)), hex_, soft, name)
        else:
            block(size, (x + ax, ay, z + az), hex_, soft, name)

    lay((w, h, 0.03), (0, y, 0.005), GLASS, 0, part)
    lay((w, h, 0.012), (0, y, 0.028), LIGHT, 0, lit)
    for side in (-1, 1):
        lay((0.07, h + 0.12, 0.09), (side * w / 2, y - 0.06, 0.03), trim, 0.015, part)
    for up in (y - 0.04, y + h - 0.03):
        lay((w + 0.07, 0.07, 0.09), (0, up, 0.03), trim, 0.015, part)
    lay((0.035, h, 0.05), (0, y, 0.035), trim, 0.008, part)
    lay((w, 0.035, 0.05), (0, y + h * 0.55, 0.035), trim, 0.008, part)
    if sill:
        lay((w + 0.24, 0.07, 0.17), (0, y - 0.1, 0.06), trim, 0.02, part)


def door(w, h, x, y, z, part="still", leaf=TEAL):
    block((w + 0.22, h + 0.1, 0.1), (x, y, z), CREAM, 0.02, part)
    block((w, h, 0.1), (x, y, z + 0.03), leaf, 0.015, part)
    for side in (-1, 1):
        for low, high in ((0.12, 0.3), (0.5, 0.42)):
            block((w * 0.34, h * high, 0.04), (x + side * w * 0.22, y + h * low, z + 0.075), PINE if leaf == TEAL else leaf, 0.012, part)
    ball(0.045, (x + w * 0.38, y + h * 0.45, z + 0.12), OCHRE, part=part)
