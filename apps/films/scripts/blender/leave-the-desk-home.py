"""Home: one open room, a door beside it, one big red roof. And what stands in the room."""
import math
import os
import sys

sys.path.append(os.path.dirname(__file__))
from leave_the_desk_shapes import (  # noqa: E402
    CREAM, DEEP_RED, GLASS, GREEN, RED, WOOD,
    ball, cut, plate, post, ring, roof, rounded, turned, under,
)  # fmt: skip
from toybox import box, save, start  # noqa: E402

INSIDE = "#e07a4c"
FLOOR = "#b9602f"

# The house. The floor of the room is at 0, its middle at the origin.
start()
HALF, DEEP, HIGH = 3.0, 2.3, 3.7
window = rounded(3.5, 1.72, 0.28, 1.66)
back = plate([(-HALF - 0.3, -0.15), (HALF + 0.3, -0.15), (HALF + 0.3, HIGH + 0.1), (-HALF - 0.3, HIGH + 0.1)], 0.24, "y", (0, DEEP + 0.17, 0), CREAM, 0)
cut(back, window, "y", (0, DEEP, 0))
lining = plate([(-HALF - 0.02, 0), (HALF + 0.02, 0), (HALF + 0.02, HIGH), (-HALF - 0.02, HIGH)], 0.06, "y", (0, DEEP + 0.03, 0), INSIDE, 0)
cut(lining, window, "y", (0, DEEP, 0))
for side in (-1, 1):
    box((0.3, DEEP * 2 + 0.34, HIGH + 0.25), (side * (HALF + 0.17), 0.12, -0.15), CREAM, 0.09)
    box((0.06, DEEP * 2 - 0.02, HIGH), (side * (HALF + 0.01), 0.02, 0), INSIDE, 0.01)
box((HALF * 2 + 0.5, DEEP * 2 + 0.3, 0.2), (0, 0, -0.2), CREAM, 0.05)
box((HALF * 2, DEEP * 2 - 0.02, 0.05), (0, 0.02, 0), FLOOR, 0.01)
box((HALF * 2 + 0.1, DEEP * 2, 0.12), (0, 0, HIGH - 0.16), "#f0a468", 0.03)
# The window: a thick round frame, one cross, a deep sill.
ring(rounded(3.62, 1.84, 0.32, 1.6), rounded(3.24, 1.46, 0.2, 1.79), 0.3, "y", (0, DEEP + 0.06, 0), CREAM, 0.05)
box((0.12, 0.12, 1.56), (0, DEEP + 0.1, 1.74), CREAM, 0.04)
box((3.9, 0.5, 0.14), (0, DEEP - 0.12, 1.55), CREAM, 0.06)
# The part with the door.
FROM, TO, FRONT = HALF + 0.2, HALF + 2.75, -DEEP + 0.4
middle = (FROM + TO) / 2
box((TO - FROM, DEEP - FRONT + 0.29, HIGH + 0.25), (middle, (DEEP + 0.29 + FRONT) / 2, -0.15), CREAM, 0.1)
door = middle + 0.3
plate(rounded(1.34, 2.32, 0.03, arch=True), 0.16, "y", (door, FRONT - 0.02, -0.02), CREAM, 0.05)
plate(rounded(1.02, 2.1, 0.02, arch=True), 0.16, "y", (door, FRONT - 0.07, 0), GREEN, 0.05)
ball(0.07, (door + 0.33, FRONT - 0.18, 0.95), CREAM)
box((1.7, 0.6, 0.16), (door, FRONT - 0.3, -0.16), CREAM, 0.07)
# One roof over all.
wide = TO + HALF + 1.2
mid = (TO - HALF) / 2 - 0.05
under(wide - 0.95, DEEP * 2 + 0.5, 2.45, (mid + 0.04, 0, HIGH), CREAM, whole=DEEP * 2 + 1.5)
roof(wide, DEEP * 2 + 1.5, 2.45, 0.26, (mid, 0, HIGH + 0.02), RED, soft=0.12)
box((0.85, 0.85, 1.7), (3.9, 0.7, HIGH + 1.2), CREAM, 0.1)
box((1.05, 1.05, 0.26), (3.9, 0.7, HIGH + 2.8), DEEP_RED, 0.1)
# A dormer with a round roof.
at = (-0.1, -1.75, HIGH + 0.98)
plate(rounded(1.5, 1.42, 0.04, arch=True), 2.2, "y", (at[0], at[1] + 1.1, at[2]), CREAM, 0.05)
ring(rounded(1.86, 1.6, 0.05, arch=True), rounded(1.42, 1.38, 0.05, arch=True), 2.3, "y", (at[0], at[1] + 0.98, at[2] + 0.02), RED, 0.07)
plate(rounded(0.86, 0.98, 0.04, 0.2, arch=True), 0.1, "y", (at[0], at[1] - 0.02, at[2]), GLASS, 0.02)
plate(rounded(0.86, 0.98, 0.04, 0.2, arch=True), 0.1, "y", (at[0], at[1] - 0.035, at[2]), "#ffd894", 0.02, part="light")
box((0.07, 0.08, 1.0), (at[0], at[1] - 0.09, at[2] + 0.18), CREAM, 0.03)
save("leave-the-desk-home")

# What stands in the room.
start()
TOP, X, Y = 1.42, 0.1, 1.15
box((4.7, 1.8, 0.17), (X, Y, TOP - 0.17), WOOD, 0.08)
box((1.15, 1.45, 1.2), (X + 1.6, Y, 0.05), WOOD, 0.08)
for z in (0.14, 0.7):
    box((0.95, 0.1, 0.48), (X + 1.6, Y - 0.72, z), "#c0683a", 0.05)
    ball(0.06, (X + 1.6, Y - 0.8, z + 0.25), CREAM)
for y in (-0.6, 0.6):
    post(0.09, 0.13, TOP - 0.1, (X - 2.0, Y + y, 0), WOOD, 0.03)
# A chair, a little turned away, as somebody left it.
seat = box((0.95, 0.9, 0.2), (0.45, -0.55, 0.66), GREEN, 0.1, turn=-0.5)
for x, y in ((-0.32, -0.3), (0.32, -0.3), (-0.32, 0.3), (0.32, 0.3)):
    turn = -0.5
    post(0.05, 0.07, 0.7, (0.45 + x * math.cos(turn) - y * math.sin(turn), -0.55 + x * math.sin(turn) + y * math.cos(turn), 0), WOOD, 0.02)
rest = plate(rounded(0.95, 0.62, 0.2, 0.72), 0.16, "y", (0, -0.42, 0), GREEN, 0.07)
rest.rotation_euler[2], rest.location = -0.5, (0.45, -0.55, 0)
# A round rug.
turned([(0, 0.05), (1.75, 0.05), (1.8, 0.075), (1.75, 0.1), (0, 0.1)], (0.1, -0.75, 0), CREAM, sides=56)
# Lamp, mug, two books, and a plant in the window.
LAMP = (-1.55, 1.35)
turned([(0, 0), (0.3, 0), (0.32, 0.05), (0.28, 0.1), (0, 0.11)], (*LAMP, TOP), GREEN)
post(0.045, 0.045, 1.05, (*LAMP, TOP + 0.05), GREEN, 0)
turned([(0.16, 0.6), (0.3, 0.52), (0.44, 0.3), (0.5, 0.02), (0.47, 0.0), (0.4, 0.28), (0.27, 0.48), (0.15, 0.56), (0, 0.57)], (*LAMP, TOP + 0.9), CREAM, part="shade")
turned([(0, 0.61), (0.1, 0.61), (0.17, 0.57)], (*LAMP, TOP + 0.9), CREAM, part="shade")
ball(0.13, (*LAMP, TOP + 1.12), "#fff1cf", part="bulb")
mug = (-1.42, 0.55, TOP)
turned([(0, 0), (0.15, 0), (0.18, 0.04), (0.18, 0.3), (0.165, 0.33), (0.145, 0.3), (0.14, 0.06), (0, 0.05)], mug, GREEN)
turned([(0, 0.24), (0.142, 0.24)], mug, "#5a2c1b")
import bpy  # noqa: E402
from toybox import finish  # noqa: E402

bpy.ops.mesh.primitive_torus_add(major_radius=0.095, minor_radius=0.032, location=(mug[0] + 0.19, mug[1], TOP + 0.17), rotation=(math.pi / 2, 0, 0))
finish(bpy.context.object, GREEN, 0)
for i, (size, hex_, turn) in enumerate([((0.86, 0.62, 0.17), GREEN, -0.1), ((0.76, 0.56, 0.15), CREAM, 0.12)]):
    box(size, (1.72, 1.35, TOP + i * 0.17), hex_, 0.05, turn)
pot = (1.25, 2.18, 1.69)
turned([(0, 0), (0.19, 0), (0.23, 0.05), (0.28, 0.32), (0.27, 0.36), (0.22, 0.34), (0, 0.32)], pot, CREAM)
for a, lean, tall in [(0.3, 0.55, 0.62), (1.7, 0.5, 0.66), (2.9, 0.6, 0.6), (4.2, 0.5, 0.64), (5.3, 0.55, 0.6), (0.9, 0.08, 0.78)]:
    leaf = ball(0.5, (0, 0, 0.5), "#3f8f62", (0.42, 0.16, 1))
    leaf.data.transform(__import__("mathutils").Matrix.Translation((0, 0, 0.5)))
    leaf.scale = (tall,) * 3
    leaf.location = (pot[0], pot[1], pot[2] + 0.28)
    leaf.rotation_euler = (lean, 0, a)
save("leave-the-desk-room")
