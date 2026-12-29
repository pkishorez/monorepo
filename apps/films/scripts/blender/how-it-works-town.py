"""What stands around in the town: three houses, a church, trees, the bridge, and far off the servers."""
import os
import random
import sys

sys.path.append(os.path.dirname(__file__))
from how_it_works_shapes import *  # noqa: E402,F403
from toybox import save, start  # noqa: E402


def house(name, half, eave, ridge, deep, wall, tones, floors, across, brick=False):
    start()
    block((half * 2, eave + 0.4, deep), (0, -0.4, 0), wall, 0.015)
    prism(gable(half, eave, ridge, eave - 0.05), -deep / 2 + 0.005, deep / 2 - 0.005, wall, 0.01)
    boards(half, eave, ridge, (0, 0.02, 0), deep + 0.24, tones, over=0.16, rows=5, thick=0.05)
    for floor in range(floors):
        for i in range(across):
            x = (i - (across - 1) / 2) * (half * 2 - 0.35) / max(1, across - 0.4)
            if floor == 0 and i == across - 1:
                block((0.34, 0.68, 0.05), (x, 0, deep / 2), TEAL, 0.01)
                continue
            y = 0.3 + floor * 0.78
            for face in (1, -1):
                z = face * deep / 2
                block((0.34, 0.46, 0.04), (x, y - 0.03, z), CREAM, 0.008)
                block((0.25, 0.37, 0.05), (x, y + 0.015, z + face * 0.004), GLASS, 0)
                block((0.25, 0.37, 0.05), (x, y + 0.015, z + face * 0.008), LIGHT, 0, "light")
    block((0.22, 0.62, 0.22), (half * 0.45, ridge - 0.42, -deep * 0.2), BRICK, 0.01)
    block((0.28, 0.05, 0.28), (half * 0.45, ridge + 0.18, -deep * 0.2), CREAM, 0.01)
    save(name)


house("how-it-works-house-1", 0.95, 1.45, 2.35, 1.9, CREAM, (ROOF, ROOF_TOO), 2, 2)
house("how-it-works-house-2", 0.8, 2.3, 3.1, 1.6, OCHRE, (ROOF_TOO, "#a94b32"), 3, 3)
house("how-it-works-house-3", 1.0, 1.35, 2.3, 2.1, "#8fa49b", (SLATE, SLATE_TOO), 2, 3)

start()
block((1.3, 5.2, 1.3), (0, -0.4, 0), CREAM, 0.02)
block((1.46, 0.12, 1.46), (0, 4.72, 0), CREAM, 0.02)
block((1.4, 0.08, 1.4), (0, 2.6, 0), CREAM, 0.02)
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.1, radius2=0.02, depth=2.6, location=(0, 0, 6.12), rotation=(0, 0, math.pi / 4))
finish(bpy.context.object, SLATE, 0.02)
ball(0.07, (0, 7.45, 0), OCHRE)
drum(0.4, 0.05, (0, 3.75, 0.66), DARK, 0.01, facing=True)
drum(0.35, 0.05, (0, 3.75, 0.68), "#f1e8d6", 0.01, facing=True)
block((0.03, 0.27, 0.02), (0, 3.75, 0.71), DARK, 0)
block((0.2, 0.03, 0.02), (0.09, 3.74, 0.71), DARK, 0)
prism(pane(0.4, 0.95, 0, 1.4, 0.19), 0.64, 0.68, GLASS, 0)
block((2.1, 2, 3.2), (0, -0.4, -2), CREAM, 0.015)
prism(gable(1.05, 1.55, 2.7, 1.5), -3.58, -0.42, CREAM, 0)
boards(1.05, 1.55, 2.7, (0, 0.02, -2), 3.3, (SLATE, SLATE_TOO), over=0.16, rows=5, thick=0.05)
save("how-it-works-church")

# Trees with crowns of a few clumps, grown into each other. One is slim.
random.seed(4)
for name, clumps, trunk in (
    ("how-it-works-tree-1", [(0, 1.75, 0, 0.62), (-0.5, 1.4, 0.1, 0.46), (0.52, 1.45, 0.05, 0.48), (0.05, 1.35, 0.42, 0.42), (0.1, 1.4, -0.42, 0.42), (-0.2, 2.1, 0.05, 0.36)], 1.1),
    ("how-it-works-tree-2", [(0.05, 1.5, 0, 0.55), (-0.42, 1.25, 0.12, 0.38), (0.42, 1.2, 0.1, 0.4), (0.2, 1.72, 0.18, 0.34)], 0.95),
    ("how-it-works-tree-3", [(0, 0.85, 0, 0.36), (0, 1.25, 0, 0.36), (0.02, 1.65, 0, 0.29), (0, 1.98, 0, 0.19)], 0.6),
):
    start()
    drum(0.09, trunk + 0.3, (0, -0.15, 0), DARK, 0, top=0.055)
    # Balls, not one blob: the clumps should still be seen.
    for x, y, z, r in clumps:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(x, -z, y))
        ball_ = bpy.context.object
        ball_.scale = (1, 1, 0.88 if name[-1] != "3" else 1.25)
        for spot in ball_.data.vertices:
            n = spot.co.normalized()
            spot.co *= 1 + 0.045 * math.sin(n.x * 7 + x * 9) * math.sin(n.y * 6 + z * 9) * math.sin(n.z * 7)
        finish(ball_, "#4d7155", 0, part="crown")
    save(name)

# A bridge of stone with three arches, 12 long.
start()
line = [(-6, -1.6), (6, -1.6), (6, 0.7), (3, 1.15), (0, 1.3), (-3, 1.15), (-6, 0.7)]
arches = [pane(2.6, 3.4, x, -2.9 + rise, 1.28) for x, rise in ((-3.4, 0), (0, 0.35), (3.4, 0))]
prism(line, -0.95, 0.95, "#c9a58b", 0.02, holes=arches)
for z in (-0.95, 0.95):
    prism([(-6.1, 0.62), (-3, 1.08), (0, 1.23), (3, 1.08), (6.1, 0.62), (6.1, 1.02), (3, 1.48), (0, 1.63), (-3, 1.48), (-6.1, 1.02)], z - 0.09, z + 0.09, CREAM, 0.02)
    for x, rise in ((-3.4, 0), (0, 0.35), (3.4, 0)):
        arch = pane(2.6, 3.4, x, -2.9 + rise, 1.28)
        prism(grown(arch, 0.17), z - 0.03, z + 0.03, CREAM, 0.01, holes=[grown(arch, 0.0)])
save("how-it-works-bridge")

# The servers: big, plain, without a window.
start()
GREY, DULL = "#b3b1a8", "#9c9b94"
block((15, 4.4, 7), (0, -0.4, 0), GREY, 0.03)
block((15.2, 0.24, 7.2), (0, 3.95, 0), DULL, 0.03)
for i in range(24):
    block((0.07, 3.7, 0.24), (-7.2 + i * 0.626, 0, 3.55), DULL, 0.01)
block((9, 3.2, 6), (13, -0.4, -1.5), GREY, 0.03)
block((9.2, 0.2, 6.2), (13, 2.75, -1.5), DULL, 0.03)
for i in range(5):
    block((1.7, 0.75, 1.7), (-5.6 + i * 2.8, 4.15, 0.6), DULL, 0.04)
    drum(0.62, 0.12, (-5.6 + i * 2.8, 4.88, 0.6), "#7f7f7a", 0.02)
block((1.5, 1.6, 0.5), (5, 0, 3.6), "#7f7f7a", 0.01)
save("how-it-works-servers")
