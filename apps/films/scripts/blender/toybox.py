"""What every model script needs: rounded shapes in a colour, and `save`, which films can read.

blender -b --factory-startup -P scripts/blender/<model>.py
"""
import base64
import json
import math
import os

import bpy
import numpy as np

MODELS = os.path.join(os.path.dirname(__file__), "../../films/launch/models")


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def colour(hex_):
    known = bpy.data.materials.get(hex_)
    if known:
        return known
    return bpy.data.materials.new(hex_)


def finish(thing, hex_, soft=0.04, steps=3, part="still"):
    """Colours a shape, rounds its edges and says which part of the model it is."""
    thing.data.materials.clear()
    thing.data.materials.append(colour(hex_))
    thing["part"] = part
    for face in thing.data.polygons:
        face.use_smooth = True
    if soft:
        bevel = thing.modifiers.new("soft", "BEVEL")
        bevel.width, bevel.segments = soft, steps
        bevel.limit_method, bevel.angle_limit = "ANGLE", math.radians(40)
        bevel.harden_normals = True
        thing.modifiers.new("light", "WEIGHTED_NORMAL").keep_sharp = True
    return thing


def box(size, at, hex_, soft=0.04, turn=0, part="still"):
    """`size` is wide, deep, high, and `at` the middle of its bottom, as Blender has them: z is up, -y is the front."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(at[0], at[1], at[2] + size[2] / 2), rotation=(0, 0, turn))
    thing = bpy.context.object
    thing.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(thing, hex_, min(soft, min(size) * 0.45), part=part)


def save(name):
    """Joins what has the same part and colour, and writes it as films/launch/models/<name>.json, y up, front to +z."""
    look = bpy.context.evaluated_depsgraph_get()
    piles = {}
    for thing in bpy.context.scene.objects:
        if thing.type not in {"MESH", "CURVE", "SURFACE", "META", "FONT"}:
            continue
        real = thing.evaluated_get(look)
        mesh = real.to_mesh()
        mesh.calc_loop_triangles()
        turn = np.array(real.matrix_world)
        spots = np.empty(len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", spots)
        spots = spots.reshape(-1, 3) @ turn[:3, :3].T + turn[:3, 3]
        ways = np.array([n.vector[:] for n in mesh.corner_normals]).reshape(-1, 3) @ np.linalg.inv(turn[:3, :3])
        ways /= np.maximum(np.linalg.norm(ways, axis=1, keepdims=True), 1e-9)
        for face in mesh.loop_triangles:
            slot = thing.material_slots[face.material_index].material.name if thing.material_slots else "#ffffff"
            pile = piles.setdefault((thing.get("part", "still"), slot[:7]), ([], []))
            for corner in range(3):
                pile[0].append(spots[face.vertices[corner]])
                pile[1].append(ways[face.loops[corner]])
        real.to_mesh_clear()
    parts = []
    for (part, hex_), (at, way) in sorted(piles.items()):
        both = np.round(np.hstack([np.array(at), np.array(way)]), 4)
        both, index = np.unique(both, axis=0, return_inverse=True)
        place = both[:, [0, 2, 1]] * (1, 1, -1)
        normal = both[:, [3, 5, 4]] * (1, 1, -1)
        pack = lambda numbers, kind: base64.b64encode(np.ascontiguousarray(numbers).astype(kind).tobytes()).decode()
        parts.append({
            "part": part,
            "colour": hex_,
            "position": pack(place, "<f4"),
            "normal": pack(np.round(normal * 32767), "<i2"),
            "index": pack(index.reshape(-1), "<u4"),
        })  # fmt: skip
    os.makedirs(MODELS, exist_ok=True)
    out = os.path.join(MODELS, f"{name}.json")
    with open(out, "w") as file:
        json.dump(parts, file)
    print(f"{out}: {len(parts)} parts, {os.path.getsize(out) / 1e6:.1f} MB")
