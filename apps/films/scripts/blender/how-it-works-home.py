"""Home: a cottage whose room stands open to the viewer, with a desk at its window. One unit is 0.75 m of a real one."""
import os
import sys

sys.path.append(os.path.dirname(__file__))
from how_it_works_shapes import *  # noqa: E402,F403
from toybox import save, start  # noqa: E402

start()
HALF, DEEP, HIGH, RIDGE = 3.0, 2.2, 3.45, 6.3
# The room: floor, three walls, and the window over the desk.
hole = pane(3.0, 1.9, 0.95, 1.22, 0.02)
block((6.7, 0.35, 4.9), (0, -0.4, 0), STONE, 0.03)
prism([(-HALF - 0.22, -0.1), (HALF + 0.22, -0.1), (HALF + 0.22, HIGH), (-HALF - 0.22, HIGH)], -DEEP - 0.24, -DEEP - 0.04, CREAM, 0.02, holes=[hole])
prism([(-HALF, 0), (HALF, 0), (HALF, HIGH), (-HALF, HIGH)], -DEEP - 0.05, -DEEP, CLAY, 0, holes=[hole])
for side in (-1, 1):
    block((0.22, HIGH + 0.1, DEEP * 2 + 0.2), (side * (HALF + 0.13), -0.1, -0.02), CREAM, 0.02)
    block((0.04, HIGH, DEEP * 2 - 0.04), (side * (HALF + 0.005), 0, 0), "#aa7059", 0)
    block((0.05, 0.2, DEEP * 2 - 0.1), (side * (HALF - 0.03), 0.04, 0), CREAM, 0.015)
block((6, 0.2, 0.05), (0, 0.04, -DEEP + 0.03), CREAM, 0.015)
for i in range(22):
    block((6, 0.05, 0.196), (0, 0, -DEEP + 0.1 + i * 0.2), (OAK, "#b28358", "#bf9166")[(i * 2) % 3], 0.006)
block((6.3, 0.1, DEEP * 2 + 0.1), (0, HIGH - 0.02, 0), "#dccbae", 0.01)
for x in (-2, 0, 2):
    block((0.16, 0.16, DEEP * 2 - 0.1), (x, HIGH - 0.17, 0), WOOD, 0.02)
prism(grown(hole, 0.1), -DEEP - 0.03, -DEEP + 0.09, CREAM, 0.02, holes=[grown(hole, -0.01)])
block((0.07, 1.9, 0.09), (0.95, 1.22, -DEEP - 0.06), CREAM, 0.015)
block((3.0, 0.05, 0.07), (0.95, 2.42, -DEEP - 0.06), CREAM, 0.012)
block((3.4, 0.06, 0.3), (0.95, 1.14, -DEEP + 0.08), CREAM, 0.025)
# The gable over it, clad in boards.
prism(gable(HALF + 0.24, HIGH, RIDGE, HIGH - 0.02), DEEP - 0.06, DEEP + 0.12, CREAM, 0.015)
prism(gable(HALF + 0.24, HIGH, RIDGE, HIGH - 0.02), -DEEP - 0.24, -DEEP - 0.06, CREAM, 0.015)
for i in range(9):
    y = HIGH + 0.2 + i * 0.27
    w = 2 * (HALF + 0.1) * (RIDGE - y - 0.3) / (RIDGE - HIGH)
    if w > 0.3:
        block((w, 0.25, 0.05), (0, y, DEEP + 0.13), "#e2d3b7", 0.012)
block((6.8, 0.24, 0.16), (0, HIGH - 0.06, DEEP + 0.1), CREAM, 0.03)
sash(0.8, 0.95, 0, 4.15, DEEP + 0.16)
boards(HALF + 0.24, HIGH, RIDGE, (0, 0.04, 0), DEEP * 2 + 0.95, (ROOF, ROOF_TOO, "#c56244"), over=0.4, rows=9)
lean = math.atan2(RIDGE - HIGH, HALF + 0.24)
long = math.hypot(HALF + 0.24, RIDGE - HIGH) + 0.42
for side in (-1, 1):
    # Bargeboards along the slopes.
    d = long / 2
    bpy.ops.mesh.primitive_cube_add(size=1, location=(side * d * math.cos(lean), -(DEEP + 0.44), RIDGE - d * math.sin(lean) - 0.06))
    board = bpy.context.object
    board.scale = (long, 0.07, 0.2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    board.rotation_euler = (0, side * lean, 0)
    finish(board, CREAM, 0.015, 2)
# The wing with the door.
block((3.3, 3.5, 3.5), (4.75, -0.1, -0.3), CREAM, 0.02)
block((3.45, 0.35, 3.65), (4.75, -0.4, -0.3), STONE, 0.03)
for x in (3.12 + 0.02, 6.38 - 0.02):
    prism([(-(1.75) + 0.3, 3.35), (0.3, 4.95), (1.75 + 0.3, 3.35)], 0, 0.1, CREAM, 0, "still")
    side = bpy.context.scene.objects[-1]
    side.rotation_euler = (0, 0, math.pi / 2)
    side.location = (x, 0, 0)
boards(1.75, 3.35, 4.9, (4.82, 0.04, -0.3), 3.75, (ROOF, ROOF_TOO, "#c56244"), along="x", over=0.3, rows=6)
door(1.15, 2.65, 4.1, -0.05, 1.45)
block((1.5, 0.08, 0.6), (4.1, 2.92, 1.75), ROOF, 0.02)
for side in (-1, 1):
    block((0.07, 0.3, 0.4), (4.1 + side * 0.6, 2.62, 1.65), WOOD, 0.015)
block((1.5, 0.16, 0.6), (4.1, -0.4, 1.8), STONE, 0.03)
block((1.25, 0.14, 0.4), (4.1, -0.24, 1.68), STONE, 0.03)
sash(1.05, 1.45, 5.55, 1.15, 1.45)
sash(1.05, 1.45, 0.4, 1.15, 6.4, turned=True)
block((0.09, 0.26, 0.1), (3.32, 2.1, 1.52), DARK, 0.02)
block((0.13, 0.2, 0.13), (3.32, 2.13, 1.58), LIGHT, 0.02, "light")
# The chimney.
block((0.75, 1.9, 0.6), (1.7, 4.5, -0.9), BRICK, 0.02)
block((0.92, 0.14, 0.77), (1.7, 6.3, -0.9), CREAM, 0.03)
for x in (1.52, 1.88):
    drum(0.11, 0.3, (x, 6.42, -0.9), ROOF, 0.02, top=0.09)
save("how-it-works-home")

# What stands in the room.
start()
TOP = 1.0
block((2.0, 0.05, 0.94), (0.35, TOP - 0.05, -1.68), WOOD, 0.012)
for x in (-0.58, 1.28):
    for z in (-2.08, -1.28):
        block((0.07, TOP - 0.1, 0.07), (x, 0.05, z), WOOD, 0.01)
block((1.84, 0.12, 0.03), (0.35, TOP - 0.17, -1.26), "#70432d", 0.008)
block((0.5, 0.5, 0.8), (1.0, TOP - 0.55, -1.7), "#70432d", 0.01)
for y in (TOP - 0.53, TOP - 0.3):
    block((0.44, 0.21, 0.02), (1.0, y, -1.29), WOOD, 0.008)
    ball(0.018, (1.0, y + 0.11, -1.27), OCHRE)
# A chair, pushed back, with nobody in it.
turn = -0.5
def chair(size, x, y, z, hex_=TEAL):
    block(size, (0.95 + x * math.cos(turn) + z * math.sin(turn), y, -0.55 - x * math.sin(turn) + z * math.cos(turn)), hex_, 0.02, turn=turn)
chair((0.6, 0.07, 0.56), 0, 0.56, 0)
chair((0.6, 0.3, 0.05), 0, 0.86, 0.27)
for x in (-0.25, 0.25):
    chair((0.05, 1.08, 0.05), x, 0.05, 0.27, DARK)
    chair((0.05, 0.54, 0.05), x, 0.05, -0.23, DARK)
block((3.4, 0.02, 2.1), (0.2, 0.05, 0.6), "#c98f78", 0.006)
block((3.2, 0.02, 1.9), (0.2, 0.054, 0.6), "#d8b596", 0.006)
# Shelves of books on the left, and a sofa.
tones = [ROOF, CREAM, TEAL, OCHRE, CLAY, "#8a9a72", CREAM, DARK]
for row, y in enumerate((1.75, 2.3)):
    block((1.5, 0.045, 0.3), (-1.95, y, -2.03), WOOD, 0.01)
    x = -2.62
    for i in range(17 - row * 3):
        wide = 0.042 + (i * 7 + row) % 3 * 0.011
        block((wide, 0.27 + (i * 5 + row) % 4 * 0.025, 0.2), (x + wide / 2, y + 0.045, -2.05), tones[(i * 3 + row * 2) % 8], 0.005)
        x += wide + 0.004
block((1.1, 0.42, 2.4), (-2.35, 0.1, -0.1), "#8a9a72", 0.08)
block((0.32, 0.95, 2.4), (-2.78, 0.1, -0.1), "#8a9a72", 0.08)
for z in (-1.25, 1.05):
    block((1.1, 0.66, 0.26), (-2.35, 0.1, z), "#8a9a72", 0.08)
block((0.16, 0.42, 0.44), (-2.45, 0.56, 0.6), OCHRE, 0.07, turn=0.25)
# A lamp, a mug, a pile of books.
lamp = (-0.44, -1.95)
drum(0.1, 0.025, (lamp[0], TOP, lamp[1]), DARK, 0.008)
drum(0.011, 0.44, (lamp[0], TOP, lamp[1]), OCHRE, 0)
drum(0.17, 0.2, (lamp[0], TOP + 0.4, lamp[1]), "#e4cfa6", 0.008, "shade", top=0.11)
drum(0.05, 0.12, (0.62, TOP, -1.62), CREAM, 0.008, top=0.054)
drum(0.045, 0.006, (0.62, TOP + 0.117, -1.62), DARK, 0)
bpy.ops.mesh.primitive_torus_add(major_radius=0.034, minor_radius=0.008, location=(0.685, 1.62, TOP + 0.062), rotation=(math.pi / 2, 0, 0))
finish(bpy.context.object, CREAM, 0)
for i, (w, d, hex_, a) in enumerate(((0.34, 0.25, TEAL, 0.1), (0.31, 0.23, CREAM, -0.08), (0.27, 0.2, ROOF, 0.16))):
    block((w, 0.042, d), (1.08, TOP + i * 0.043, -1.78), hex_, 0.008, turn=a)
# A plant on the sill.
drum(0.075, 0.13, (1.3, 1.2, -2.1), ROOF, 0.012, top=0.095)
for i in range(11):
    a = i * 2.4
    ball(0.1, (1.3 + math.cos(a) * 0.075, 1.4 + (i % 4) * 0.045, -2.1 + math.sin(a) * 0.05), ("#4d7155", "#5f8260")[i % 2], 1)
    leaf = bpy.context.object
    leaf.scale = (0.4, 0.3, 1.0)
    leaf.rotation_euler = (math.sin(a) * 0.5, math.cos(a) * 0.7, 0)
block((0.52, 0.7, 0.03), (-0.86, 1.75, -2.18), DARK, 0.008)
block((0.44, 0.62, 0.02), (-0.86, 1.79, -2.165), "#e6d9bf", 0.004)
block((0.34, 0.2, 0.015), (-0.86, 1.88, -2.155), "#8a9a72", 0.003)
save("how-it-works-room")
