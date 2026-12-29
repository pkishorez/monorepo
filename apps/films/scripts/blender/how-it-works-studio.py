"""The studio across the river: three floors, the lowest open to the viewer, with a second computer in it."""
import os
import sys

sys.path.append(os.path.dirname(__file__))
from how_it_works_shapes import *  # noqa: E402,F403
from toybox import save, start  # noqa: E402

start()
HALF, DEEP, HIGH = 2.9, 2.0, 3.2
TOP = 8.0
left, right = -HALF - 0.22, HALF + 1.95
mid, wide = (left + right) / 2, right - left
block((wide + 0.2, 0.35, DEEP * 2 + 0.5), (mid, -0.4, 0), STONE, 0.03)
# The open room.
block((6.0, HIGH + 0.1, 0.2), (0, -0.1, -DEEP - 0.12), OCHRE, 0.01)
block((5.8, HIGH, 0.05), (0, 0, -DEEP + 0.01), "#6d8078", 0)
for side in (-1, 1):
    block((0.22, HIGH + 0.1, DEEP * 2 + 0.24), (side * (HALF + 0.11), -0.1, 0), OCHRE, 0.015)
    block((0.04, HIGH, DEEP * 2 - 0.04), (side * (HALF - 0.01), 0, 0), "#64776f", 0)
block((5.8, 0.18, 0.05), (0, 0.04, -DEEP + 0.05), CREAM, 0.015)
for i in range(10):
    block((5.8, 0.05, 0.39), (0, 0, -DEEP + 0.2 + i * 0.4), ("#a9805a", "#a0774f", "#b18863")[(i * 2) % 3], 0.008)
# The part with the door, and the floors above.
block((right - HALF - 0.1, HIGH + 0.2, DEEP * 2 + 0.24), ((HALF + 0.1 + right) / 2, -0.1, 0), OCHRE, 0.015)
block((wide, TOP - HIGH, DEEP * 2 + 0.24), (mid, HIGH, 0), OCHRE, 0.02)
block((wide + 0.16, 0.16, DEEP * 2 + 0.4), (mid, HIGH - 0.02, 0), CREAM, 0.03)
block((wide + 0.06, 0.1, DEEP * 2 + 0.3), (mid, HIGH + 2.35, 0), CREAM, 0.02)
block((wide + 0.34, 0.2, DEEP * 2 + 0.58), (mid, TOP - 0.12, 0), CREAM, 0.04)
front = DEEP + 0.12
for row in range(2):
    for i in range(5):
        x = left + 0.95 + i * (wide - 1.9) / 4
        sash(0.72, 1.35, x, HIGH + 0.62 + row * 2.35, front, lit=f"light{(i + row * 2) % 3}")
for row in range(2):
    for z in (-1, 1):
        sash(0.72, 1.35, z, HIGH + 0.62 + row * 2.35, right, lit=f"light{(row + (z > 0)) % 3}", turned=True)
door(0.95, 2.05, HALF + 1.0, -0.05, front, leaf=TEAL)
block((1.25, 0.34, 0.06), (HALF + 1.0, 2.17, front + 0.02), GLASS, 0.01)
block((1.4, 0.14, 0.45), (HALF + 1.0, -0.4, front + 0.3), STONE, 0.03)
# An awning over the open room, rolled in.
block((5.7, 0.2, 0.26), (0, HIGH - 0.24, front + 0.06), TEAL, 0.06)
# The roof, of slate, its ridge along the street.
boards(DEEP + 0.12, 0, 1.9, (mid, TOP + 0.05, 0), wide + 0.5, (SLATE, SLATE_TOO, "#6f8384"), along="x", over=0.28, rows=7)
for x in (left + 0.02, right - 0.12):
    prism([(-DEEP - 0.1, TOP), (0, TOP + 1.88), (DEEP + 0.1, TOP)], 0, 0.1, OCHRE, 0, "still")
    side = bpy.context.scene.objects[-1]
    side.rotation_euler = (0, 0, math.pi / 2)
    side.location = (x + 0.1, 0, 0)
for x in (-1.6, 0.9, 3.4):
    block((0.95, 0.95, 1.3), (x, TOP + 0.42, 1.0), CREAM, 0.02)
    sash(0.55, 0.62, x, TOP + 0.6, 1.65, lit="light1", sill=False)
    plank((0.72, 0.08, 1.55), (x - 0.29, TOP + 1.52, 1.0), SLATE_TOO, tilt=-0.5)
    plank((0.72, 0.08, 1.55), (x + 0.29, TOP + 1.52, 1.0), SLATE_TOO, tilt=0.5)
for x in (left + 0.7, right - 0.8):
    block((0.6, 1.5, 0.8), (x, TOP + 1.0, -0.6), BRICK, 0.02)
    block((0.75, 0.12, 0.95), (x, TOP + 2.45, -0.6), CREAM, 0.02)
    for z in (-0.8, -0.4):
        drum(0.09, 0.26, (x, TOP + 2.55, z), ROOF, 0.02, top=0.075)
save("how-it-works-studio")

# What stands in the studio: a long table, stools, shelves, prints on the wall.
start()
T = 1.15
block((3.9, 0.1, 1.2), (-0.1, T - 0.1, -0.75), "#d9cbb0", 0.02)
for x in (-1.75, 1.55):
    for side in (-1, 1):
        block((0.08, T - 0.1, 0.08), (x + side * 0.22, 0.05, -0.75), WOOD, 0.012)
    block((0.6, 0.08, 0.9), (x, T - 0.19, -0.75), WOOD, 0.012)
drum(0.3, 0.09, (0.9, 0.72, 0.45), ROOF, 0.03)
drum(0.04, 0.68, (0.9, 0.05, 0.45), DARK, 0)
drum(0.26, 0.04, (0.9, 0.05, 0.45), DARK, 0.01)
for i, (x, w, h, hex_) in enumerate(((-2.1, 0.75, 0.95, "#c98f78"), (-1.2, 0.6, 0.8, "#dcc39a"), (1.15, 0.6, 0.8, "#8a9a72"), (2.05, 0.8, 0.6, "#d6a046"))):
    y = 1.75 + (0.95 - h) / 2
    block((w + 0.12, h + 0.12, 0.05), (x, y - 0.06, -DEEP + 0.06), CREAM, 0.012)
    block((w - 0.1, h - 0.1, 0.03), (x, y + 0.05, -DEEP + 0.08), hex_, 0.005)
drum(0.09, 0.2, (-1.7, T, -0.9), TEAL, 0.012, top=0.1)
for i in range(4):
    drum(0.012, 0.32, (-1.75 + i * 0.035, T + 0.06, -0.9), (OCHRE, ROOF, CREAM, WOOD)[i], 0, lean=(i - 1.5) * 0.14)
block((0.75, 0.05, 0.5), (1.25, T, -0.7), CREAM, 0.008, turn=0.15)
block((0.6, 0.03, 0.4), (1.28, T + 0.05, -0.7), "#c98f78", 0.005, turn=0.05)
for x in (-1.2, 1.0):
    drum(0.012, 0.75, (x, 2.45, 0.1), DARK, 0)
    drum(0.24, 0.2, (x, 2.26, 0.1), DARK, 0.012, top=0.07)
    ball(0.09, (x, 2.27, 0.1), LIGHT, part="bulb")
save("how-it-works-bench")
