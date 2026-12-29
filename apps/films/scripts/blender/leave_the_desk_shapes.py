"""Shapes that every model of the film "Leave the desk" uses."""
import math

import bmesh
import bpy
from toybox import finish

CREAM = "#f8e6c4"
RED = "#bd3f2a"
DEEP_RED = "#a83723"
GREEN = "#2f6f63"
GLASS = "#355f5c"
WOOD = "#a8552f"


def mesh(name, points, faces, hex_, soft=0.04, steps=3, part="still"):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    work = bmesh.new()
    work.from_mesh(data)
    bmesh.ops.recalc_face_normals(work, faces=work.faces)
    work.to_mesh(data)
    work.free()
    thing = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(thing)
    return finish(thing, hex_, soft, steps, part)


def slope(u, rise):
    """How high a roof is at a share of its depth, -1 to 1: it swings out at the eaves, and its ridge is round."""
    a = math.sqrt(u * u + 0.004) - 0.0633
    return rise * max(0, 1 - a / 0.939) ** 1.28


def plate(outline, along, axis, at, hex_, soft=0.04, steps=3, part="still"):
    """An outline, (across, up), pushed out along `axis`, centred on `at`."""
    n = len(outline)
    points = []
    for side in (-along / 2, along / 2):
        for a, z in outline:
            points.append((at[0] + side, at[1] + a, at[2] + z) if axis == "x" else (at[0] + a, at[1] + side, at[2] + z))
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return mesh("plate", points, faces, hex_, soft, steps, part)


def roof(wide, deep, rise, thick, at, hex_, axis="x", soft=0.06, part="still"):
    """A thick roof with a gentle swing, its ridge along `axis`."""
    steps = 28
    us = [2 * i / steps - 1 for i in range(steps + 1)]
    top = [(u * deep / 2, slope(u, rise) + thick) for u in us]
    low = [(u * deep / 2 * 0.985, slope(u, rise)) for u in reversed(us)]
    return plate(top + low, wide, axis, at, hex_, soft, 4, part)


def under(wide, deep, rise, at, hex_, axis="x", whole=None, soft=0.02):
    """The wall under such a roof. `whole` is how deep the roof itself is."""
    steps = 24
    whole = whole or deep
    us = [2 * i / steps - 1 for i in range(steps + 1)]
    line = [(u * deep / 2, slope(u * deep / whole, rise) + 0.02) for u in us]
    return plate([(-deep / 2, -0.1), *line, (deep / 2, -0.1)], wide, axis, at, hex_, soft, 2)


def rounded(wide, high, r, y0=0.0, arch=False, steps=8):
    """A rectangle with round corners, or round all over its top."""
    points = []
    top = wide / 2 - 0.001 if arch else r
    for cx, cy, rr, start in [
        (wide / 2 - r, y0 + r, r, -90),
        (wide / 2 - top, y0 + high - top, top, 0),
        (-wide / 2 + top, y0 + high - top, top, 90),
        (-wide / 2 + r, y0 + r, r, 180),
    ]:
        many = steps * 2 if arch and rr == top else steps
        for i in range(many + 1):
            a = math.radians(start + 90 * i / many)
            points.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    clean = []
    for point in points:
        if not clean or math.dist(point, clean[-1]) > 1e-4:
            clean.append(point)
    return clean


def ring(outer, inner, along, axis, at, hex_, soft=0.03, part="still"):
    """What is left of one outline when another with as many points is cut out."""
    n = len(outer)
    points = []
    for side in (-along / 2, along / 2):
        for line in (outer, inner):
            for a, z in line:
                points.append((at[0] + side, at[1] + a, at[2] + z) if axis == "x" else (at[0] + a, at[1] + side, at[2] + z))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j)]
        faces += [(i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i)]
    return mesh("ring", points, faces, hex_, soft, 3, part)


def cut(thing, outline, axis, at):
    """Cuts a hole of that outline through a thing, before its edges are rounded."""
    tool = plate(outline, 4, axis, at, "#ffffff", soft=0)
    hole = thing.modifiers.new("hole", "BOOLEAN")
    hole.object, hole.solver = tool, "EXACT"
    thing.modifiers.move(len(thing.modifiers) - 1, 0)
    look = bpy.context.evaluated_depsgraph_get()
    done = bpy.data.meshes.new_from_object(thing.evaluated_get(look), preserve_all_data_layers=True, depsgraph=look)
    thing.modifiers.clear()
    old = thing.data
    thing.data = done
    bpy.data.meshes.remove(old)
    bpy.data.objects.remove(tool)
    for face in thing.data.polygons:
        face.use_smooth = True
    return thing


def turned(profile, at, hex_, soft=0, sides=40, part="still"):
    """A round thing from its profile, (radius, up), like clay on a wheel."""
    points, faces = [], []
    n = len(profile)
    for i in range(sides):
        a = 2 * math.pi * i / sides
        points += [(at[0] + r * math.cos(a), at[1] + r * math.sin(a), at[2] + z) for r, z in profile]
    for i in range(sides):
        j = (i + 1) % sides
        faces += [(i * n + k, j * n + k, j * n + k + 1, i * n + k + 1) for k in range(n - 1)]
    thing = mesh("turned", points, faces, hex_, soft, 3, part)
    thing.modifiers.new("smooth", "SUBSURF").levels = 1
    thing.modifiers["smooth"].render_levels = 1
    return thing


def ball(r, at, hex_, flat=(1, 1, 1), part="still", fine=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=fine, ring_count=fine // 2, radius=r, location=at)
    thing = bpy.context.object
    thing.scale = flat
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(thing, hex_, 0, part=part)


def post(low, high, tall, at, hex_, soft=0.02, part="still", tip=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=low, radius2=high, depth=tall, location=(at[0], at[1], at[2] + tall / 2), rotation=tip)
    return finish(bpy.context.object, hex_, soft, part=part)
