"""The music of the film `how-it-works`. Its times are the film's: change them together."""
import numpy as np
from instruments import Score, air, bass, held, piano, pluck, rng, seconds, swell, tap

LONG = 79.7
VOICE = [
    (1.3, 6.58), (7.28, 8.83), (9.43, 15.8), (17.3, 20.33), (21.83, 25.31), (27.01, 28.85), (30.15, 35.73), (38.33, 43.14),
    (44.44, 49.12), (50.32, 56.8), (58.7, 60.32), (61.22, 63.47), (64.56, 68.61), (70.01, 74.2), (75.2, 76.69),
]  # fmt: skip
GREY, HOME, FLIES, RESTS, AWAY, BACK, EVENING, NAME = 8.6, 18.4, 28.95, 35.15, 59.6, 65.0, 69.7, 75.7

C = (36, (48, 55, 60, 64, 67), (60, 64, 67, 72, 74, 76))
Am = (45, (45, 52, 60, 64, 67), (60, 64, 69, 72, 76, 79))
F = (41, (53, 57, 60, 64, 67), (60, 65, 69, 72, 76, 77))
G = (43, (43, 55, 59, 62, 67), (59, 62, 67, 71, 74, 79))
Em = (40, (52, 55, 59, 62, 67), (59, 64, 67, 71, 74, 79))
Dm = (38, (50, 57, 60, 65, 69), (62, 65, 69, 72, 74, 77))

score = Score(LONG)


def notes(start, end, harmony, loud, steps=(0, 2, 3, 1, 4, 2), each=0.7):
    at, n = start, 0
    while at < end - 0.1:
        note = harmony[2][steps[n % len(steps)]]
        score.soft.add(at + rng.uniform(-0.006, 0.01), piano(note, loud, 3.5), 0.4, 0.4 * np.sin(n * 1.9))
        at, n = at + each, n + 1


# Everything is here: a warm, small room of music.
for at, lasts, harmony in [(0, 4.3, C), (4.3, 4.3, F)]:
    score.chord(at, lasts, harmony[1], 0.18, 0.6, 1.6)
    notes(at + 0.3, at + lasts, harmony, 0.34)

# It leaves, and the notes thin out until one is left.
for at, lasts, harmony, loud in [(GREY, 4.8, Am, 0.17), (13.4, 5.0, Dm, 0.13)]:
    score.chord(at, lasts, harmony[1][:3], loud, 0.4, 1.8)
for at, note in [(9.2, 72), (10.4, 71), (11.6, 69), (13.5, 67), (14.6, 65), (16.4, 64)]:
    score.soft.add(at, piano(note, 0.34, 4.5), 0.42, 0.1)

# And comes home.
for i, note in enumerate((55, 59, 62, 67, 71, 74, 79)):
    score.soft.add(HOME + 0.2 + i * 0.32, piano(note, 0.3 + 0.03 * i, 4), 0.42, -0.4 + 0.12 * i)
score.chord(HOME, 2.7, G[1], 0.24, 0.8, 1.2)
for at, lasts, harmony in [(21.1, 4.3, C), (25.4, 3.6, F)]:
    score.chord(at, lasts, harmony[1], 0.18, 0.6, 1.0)
    score.low.add(at, bass(harmony[0] + 12 if harmony[0] < 38 else harmony[0], lasts), 0.08)
score.soft.add(25.55, piano(79, 0.5, 4), 0.42, 0.1)
notes(26.1, FLIES, F, 0.3)

# Out of the house, over the town.
for at, lasts, harmony, loud in [(FLIES - 0.2, 2.2, Am, 0.24), (31.0, 2.1, F, 0.32), (33.1, 2.2, G, 0.4)]:
    score.chord(at, lasts, harmony[1], loud, 1.0, 1.2)
    notes(at + 0.2, at + lasts, harmony, 0.38, each=0.36)
score.dry.add(FLIES, air(6.8, 150, 650, swell), 0.05)


def bars(start, end, road, much):
    """Music that walks: one chord a bar."""
    bar = (end - start) / len(road)
    for n, harmony in enumerate(road):
        at = start + n * bar
        score.chord(at - 0.15, bar, harmony[1], 0.18 + 0.14 * much, 0.7 + 0.4 * much, 0.7)
        score.low.add(at, bass(harmony[0], bar - 0.05), 0.07 + 0.08 * much)
        for step in range(8):
            note = harmony[2][(0, 2, 3, 1, 4, 2, 5, 3)[step]]
            score.soft.add(at + step * bar / 8 + rng.uniform(-0.006, 0.01), piano(note, 0.24 + 0.18 * much, 3), 0.32, 0.45 * np.sin(step * 1.9))


bars(RESTS, 49.1, (C, Em, F, G, Am), 0.7)
bars(49.1, AWAY, (F, C, Dm, G), 0.75)
score.soft.add(RESTS, piano(84, 0.5, 6), 0.45, 0.1)
for at, note in [(48.3, 72), (48.6, 76), (48.9, 79)]:
    score.soft.add(at, piano(note, 0.4, 3), 0.4, 0.45)

# One computer is away: half of the music goes with it, and the rest carries on.
score.chord(AWAY, 5.4, Am[1][:4], 0.18, 0.5, 0.9)
notes(AWAY + 0.4, BACK - 0.4, Am, 0.3, (0, 2, 1), 0.9)
for i, note in enumerate((67, 71, 74, 79)):
    score.soft.add(BACK + i * 0.2, piano(note, 0.42, 3.5), 0.42, 0.4 - 0.1 * i)
bars(BACK, EVENING, (G, F), 0.7)

# Evening, and the name.
for at, lasts, harmony in [(EVENING, 3, Am), (EVENING + 3, 3, G)]:
    score.chord(at, lasts, harmony[1], 0.24, 0.6, 1.2)
    score.low.add(at, bass(harmony[0], lasts), 0.08)
    notes(at + 0.3, at + lasts, harmony, 0.32, each=0.75)
score.chord(NAME - 0.1, 4, C[1], 0.34, 1.0, 0.6)
score.low.add(NAME, bass(36, 4), 0.18)
for late, note, loud in [(0, 48, 0.6), (0, 60, 0.5), (0.02, 72, 0.6), (1.2, 67, 0.4), (1.8, 72, 0.4), (2.4, 76, 0.36)]:
    score.soft.add(NAME + late, piano(note, loud, 5), 0.52, 0.1)

# The place itself, only just heard: things in the air, keys, fingers on glass.
for at in (10.4, 10.7, 11.1, 13.5, 13.8, 14.2, 14.5):
    score.dry.add(at, air(1.3, 300, 1500, swell), 0.035, 0.1 + (at - 10.4) * 0.12)
for at in np.arange(18.6, 20.8, 0.33):
    score.dry.add(at, air(1.0, 300, 1500, swell), 0.03, 0.6 - (at - 18.6) * 0.3)
for at in (4.1, 4.2, 4.3, 4.5, 5.6, 5.7, 5.9, 20.7, 20.8, 20.95, 21.1):
    score.dry.add(at, pluck(84, 0.4) * np.exp(-seconds(1.1) * 14), 0.05, -0.2)


def key():
    return air(0.05, 900, 3200, lambda x: np.exp(-x * 8))


for at in np.linspace(22.9, 24.7, 20) + rng.uniform(-0.02, 0.02, 20):
    score.near.add(at, key(), rng.uniform(0.02, 0.035), -0.15)
score.near.add(24.95, key(), 0.06, -0.1)
for at in (36.4, 39.2, 54.4, 55.5, 56.7, 57.6):
    score.near.add(at, tap(), 0.2, 0.2)
score.near.add(39.35, piano(79, 0.4, 0.8) * np.exp(-seconds(0.8) * 8), 0.16, -0.4)
for at, note in ((66.6, 76), (66.75, 79)):
    score.dry.add(at, piano(note, 0.45, 1.1) * np.exp(-seconds(1.1) * 6), 0.2, 0)
score.dry.add(31.7, air(40, 200, 900, held), 0.012, 0.2)

score.save("how-it-works", VOICE, through=[(900, GREY, HOME + 0.4)])
