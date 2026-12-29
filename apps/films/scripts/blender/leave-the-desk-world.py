"""What stands around home: two houses, a tower, the train, and the mouth of the tunnel."""
import os
import sys

sys.path.append(os.path.dirname(__file__))
from leave_the_desk_shapes import CREAM, DEEP_RED, GLASS, GREEN, RED, ball, cut, plate, post, ring, roof, rounded, under  # noqa: E402
from toybox import box, save, start  # noqa: E402

LIGHT = "#ffd894"


def window(x, y, z, wide=0.34, high=0.44, axis="y"):
    line = rounded(wide, high, 0.03, arch=True, steps=4)
    out = -1 if y <= 0 else 1
    at = (x, y, z) if axis == "y" else (x, y, z)
    plate(line, 0.08, axis, at, GLASS, 0.015)
    lit = (x, y + out * 0.012, z) if axis == "y" else (x + (0.012 if x > 0 else -0.012), y, z)
    plate(line, 0.08, axis, lit, LIGHT, 0.015, part="light")


def town(name, wide, deep, high, rise, axis, spots):
    start()
    box((wide, deep, high + 0.5), (0, 0, -0.5), CREAM, 0.07)
    span, long = (deep, wide) if axis == "x" else (wide, deep)
    under(long - 0.04, span - 0.02, rise, (0, 0, high), CREAM, axis, span + 0.42)
    roof(long + 0.3, span + 0.42, rise, 0.14, (0, 0, high - 0.02), GREEN, axis, 0.06)
    for x, z in spots:
        window(x, -deep / 2 - 0.01, z)
        window(x, deep / 2 + 0.01, z)
    plate(rounded(0.36, 0.62, 0.02, arch=True, steps=4), 0.1, "y", (spots[0][0] * 0 + (0 if len(spots) % 2 == 0 else -wide / 4), -deep / 2 - 0.01, 0), GREEN, 0.02)
    save(name)


town("leave-the-desk-house", 1.7, 1.3, 1.25, 0.95, "x", [(0.42, 0.45), (-0.42, 0.45)])
town("leave-the-desk-gable", 1.3, 1.5, 1.6, 1.15, "y", [(0.33, 0.95), (-0.33, 0.95)])

start()
box((1.1, 1.1, 3.6), (0, 0, -0.5), CREAM, 0.08)
import bpy  # noqa: E402
from toybox import finish  # noqa: E402

bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.86, radius2=0.05, depth=1.7, location=(0, 0, 3.92))
finish(bpy.context.object, GREEN, 0.06)
ball(0.12, (0, 0, 4.85), RED)
for y in (-0.56, 0.56):
    window(0, y, 2.0, 0.42, 0.62)
save("leave-the-desk-tower")

# One coach, 2.3 long, its nose to +x. The first has a round nose.
for name, front in (("leave-the-desk-coach", False), ("leave-the-desk-engine", True)):
    start()
    long, wide = 2.3, 0.95
    line = rounded(long, 1.05, 0.22, 0.2) if not front else None
    if front:
        import math

        nose = [(long / 2 - 0.62 + 0.62 * math.cos(a), 0.2 + 1.05 * (0.5 + 0.5 * math.sin(a))) for a in [math.radians(-90 + 9 * i) for i in range(21)]]
        tail = [p for p in rounded(long, 1.05, 0.22, 0.2) if p[0] < 0]
        line = nose + tail
    plate(line, wide, "y", (0, 0, 0), RED, 0.16, 5)
    inner = [(x * 0.97, 0.72 + (z - 0.2) * 0.44) for x, z in line]
    for side in (-1, 1):
        for x in (-0.68, 0, 0.68) if not front else (-0.72, -0.08):
            pane = rounded(0.46, 0.36, 0.12, 0.68, steps=5)
            plate(pane, 0.06, "y", (x, side * (wide / 2 - 0.02), 0), CREAM, 0.02)
            plate(pane, 0.06, "y", (x, side * (wide / 2 - 0.012), 0), LIGHT, 0.02, part="light")
    if front:
        ball(0.09, (long / 2 - 0.02, 0, 0.62), LIGHT)
    box((long - 0.3, wide * 0.72, 0.16), (0, 0, 0.1), DEEP_RED, 0.05)
    for x in (-0.66, 0.66):
        for side in (-1, 1):
            wheel = post(0.17, 0.17, 0.12, (x, side * 0.32, 0.11), "#4a2a22", 0.03, tip=(math.pi / 2, 0, 0) if front else (1.5708, 0, 0))
    save(name)

# The mouth of the tunnel, its face to the front.
start()
wall = plate([(-2.5, -0.6), (2.5, -0.6), (2.5, 1.2), (1.5, 2.45), (-1.5, 2.45), (-2.5, 1.2)], 0.6, "y", (0, 0, 0), CREAM, 0)
hole = rounded(1.6, 2.25, 0.02, -0.55, arch=True)
cut(wall, hole, "y", (0, 0, 0))
ring(rounded(2.2, 2.55, 0.02, -0.55, arch=True), rounded(1.58, 2.24, 0.02, -0.55, arch=True), 0.42, "y", (0, -0.22, 0), CREAM, 0.08)
plate(rounded(1.7, 2.3, 0.02, -0.55, arch=True), 0.05, "y", (0, 0.34, 0), "#1f3f3a", 0)
save("leave-the-desk-tunnel")

# A cloud, soft and fat, flat below.
from toybox import colour  # noqa: E402

start()
puffs = bpy.data.metaballs.new("cloud")
puffs.resolution = puffs.render_resolution = 0.12
for x, z, r in [(-2.1, 0.55, 0.95), (-0.9, 1.0, 1.35), (0.55, 1.25, 1.6), (1.8, 0.75, 1.15), (2.8, 0.45, 0.8), (-2.9, 0.35, 0.6)]:
    puff = puffs.elements.new()
    puff.co, puff.radius = (x, 0, z), r
puffs.materials.append(colour("#fff3da"))
bpy.context.collection.objects.link(bpy.data.objects.new("cloud", puffs))
bpy.context.view_layer.update()
save("leave-the-desk-cloud")
