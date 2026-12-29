"""The music of the film `leave-the-desk`. Its times are the film's: change them together."""
import numpy as np
from instruments import Score, air, bass, held, piano, pluck, rng, seconds, swell, tap

LONG = 76.1
VOICE = [
    (1.0, 2.7), (3.4, 7.6), (9.8, 13.85), (14.45, 17.4), (18.3, 19.5), (21.1, 24.9), (29.3, 30.8), (31.6, 36.6),
    (37.5, 40.05), (41.65, 45.45), (47.05, 50.1), (51.1, 53.3), (56.66, 60.5), (62.5, 66.9), (69.1, 71.2),
]  # fmt: skip
LEAVES, RESTS, INTO, OUT, EVENING, NAME = 21.9, 29.0, 48.6, 55.1, 61.0, 69.0

D = (38, (50, 57, 62, 66, 69), (62, 66, 69, 74, 76, 78))
A = (45, (49, 57, 61, 64, 69), (61, 64, 69, 73, 76, 81))
B = (35, (47, 54, 62, 66, 69), (62, 66, 71, 74, 78, 81))
G = (43, (43, 55, 59, 62, 66), (62, 67, 71, 74, 78, 79))
E = (40, (52, 55, 59, 62, 66), (64, 67, 71, 74, 78, 79))
F = (42, (50, 57, 61, 66, 69), (61, 66, 69, 73, 76, 81))

score = Score(LONG)

# At the desk: the same few notes again and again, however many days go by. A clock beside them.
for n in range(10):
    at = 0.4 + n * 2.1
    for step, note in enumerate((66, 71, 74)):
        score.soft.add(at + step * 0.7, piano(note, 0.34 if step else 0.42, 3.5), 0.42, -0.2 + 0.2 * step)
for n in range(20):
    score.dry.add(0.75 + n * 1.05, pluck(98 if n % 2 else 95, 0.3) * np.exp(-seconds(1.1) * 30), 0.02, 0.4)
for at, lasts, harmony in [(0, 6.3, B), (6.3, 6.3, G), (12.6, 4.2, E), (16.8, 4.6, B)]:
    score.chord(at, lasts, harmony[1][:3], 0.15, 0.45, 2.2)

# The camera leaves, and the room opens into a town.
for at, lasts, harmony, loud in [(LEAVES - 0.3, 2.4, G, 0.24), (LEAVES + 2.1, 2.4, A, 0.32), (LEAVES + 4.5, 2.7, A, 0.42)]:
    score.chord(at, lasts, harmony[1], loud, 1.0, 1.4)
for i, note in enumerate((55, 59, 62, 66, 69, 73, 74, 76, 78, 81, 85)):
    score.soft.add(LEAVES + 0.4 + i * 0.6, piano(note, 0.3 + 0.03 * i, 5), 0.45, -0.4 + 0.08 * i)
score.dry.add(LEAVES, air(7.6, 150, 650, swell), 0.05)


def bars(start, end, road, full):
    """Music that walks, as evenly as a train: one chord a bar."""
    bar = (end - start) / len(road)
    for n, (harmony, much) in enumerate(zip(road, full)):
        at = start + n * bar
        score.chord(at - 0.15, bar, harmony[1], 0.18 + 0.16 * much, 0.7 + 0.5 * much, 0.7)
        score.low.add(at, bass(harmony[0], bar - 0.05), 0.07 + 0.1 * much)
        for step in range(8):
            note = harmony[2][(0, 2, 3, 1, 4, 2, 5, 3)[step]]
            late = rng.uniform(-0.006, 0.01)
            score.soft.add(at + step * bar / 8 + late, piano(note, 0.24 + 0.2 * much, 3), 0.32, 0.45 * np.sin(step * 1.9))
            if much > 0.55:
                score.soft.add(at + (step + 0.5) * bar / 8, pluck(note + 12, 0.8), 0.03 * much, -0.5 * np.sin(step * 1.9))


bars(RESTS, INTO, (D, F, G, A, B, G, E, A), (0.75, 0.6, 0.6, 0.65, 0.7, 0.75, 0.7, 0.8))
bars(INTO, OUT, (B, G, A), (0.35, 0.3, 0.55))
bars(OUT, EVENING, (D, F), (0.9, 0.85))
for at, note, loud in [(RESTS, 78, 0.55), (30.9, 81, 0.5), (40.4, 79, 0.45), (45.7, 81, 0.5), (OUT + 0.1, 86, 0.5), (60.6, 78, 0.45)]:
    score.soft.add(at, piano(note, loud, 6), 0.48, 0.1)

# Evening. Nobody is at the desk, and the first notes come back, at peace now.
for at, lasts, harmony in [(EVENING, 2.7, G), (EVENING + 2.7, 2.7, D), (EVENING + 5.4, 2.6, A)]:
    score.chord(at, lasts, harmony[1], 0.24, 0.6, 1.2)
    score.low.add(at, bass(harmony[0], lasts), 0.08)
for n in range(3):
    for step, note in enumerate((66, 71, 74) if n == 0 else (66, 69, 74)):
        score.soft.add(EVENING + 0.5 + n * 2.6 + step * 0.8, piano(note, 0.38, 4.5), 0.45, -0.2 + 0.2 * step)
score.chord(NAME - 0.1, 5, D[1], 0.34, 1.0, 0.7)
score.low.add(NAME, bass(38, 5), 0.18)
for late, note, loud in [(0, 50, 0.6), (0, 62, 0.5), (0.02, 74, 0.6), (2.6, 69, 0.4), (3.2, 74, 0.4), (3.8, 78, 0.4), (4.4, 81, 0.34)]:
    score.soft.add(NAME + late, piano(note, loud, 6), 0.52, 0.1)

# The place itself, only just heard: the train and its rails, the sea in the video.
score.dry.add(29.1, air(20, 90, 420, held), 0.035, -0.1)
at, beat = 30.4, 0
while at < 54.8:
    for hit in (0, 0.13):
        score.dry.add(at + hit, air(0.09, 180, 900, lambda x: np.exp(-x * 7)), 0.028 if at < 48 else 0.04, -0.3 + 0.025 * beat)
    at, beat = at + 1.16, beat + 1
score.dry.add(48.3, air(7.2, 55, 210, held), 0.075)
score.near.add(52.5, air(3.6, 300, 2600, swell), 0.055, 0.35)
for at in (35.96, 37.95, 39.43, 49.69, 52.43, 55.46):
    score.near.add(at, tap(), 0.2, 0.3)
for note, side in ((81, 0.35), (86, -0.35)):
    score.dry.add(57.37 + (0.12 if side < 0 else 0), piano(note, 0.5, 1.1) * np.exp(-seconds(1.1) * 6), 0.24, side)
score.dry.add(14.74, air(0.35, 110, 240, held), 0.05, 0.35)

score.save("leave-the-desk", VOICE, through=[(700, INTO, OUT)])
