"""A round, friendly tree: three soft crowns grown into one, on a short trunk."""
import os
import sys

import bpy

sys.path.append(os.path.dirname(__file__))
from toybox import colour, finish, save, start  # noqa: E402

start()
bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.13, radius2=0.08, depth=0.9, location=(0, 0, 0.45))
finish(bpy.context.object, "#7a4a35", 0.02)
puffs = bpy.data.metaballs.new("crown")
puffs.resolution = puffs.render_resolution = 0.09
for x, y, z, r in [(0, 0, 1.55, 0.95), (-0.42, 0.08, 1.2, 0.68), (0.42, -0.06, 1.25, 0.7), (0.05, -0.3, 1.1, 0.55)]:
    puff = puffs.elements.new()
    puff.co, puff.radius = (x, y, z), r
crown = bpy.data.objects.new("crown", puffs)
crown["part"] = "crown"
puffs.materials.append(colour("#4f8a5b"))
bpy.context.collection.objects.link(crown)
bpy.context.view_layer.update()
save("tree")
