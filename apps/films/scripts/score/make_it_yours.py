"""The music of the film `make-it-yours`. Its times are the film's: change them together."""
import numpy as np
from instruments import Score, air, bass, piano, pluck, rng, seconds, swell, tap

LONG = 80.4
VOICE = [
    (1.6, 4.88), (5.88, 10.58), (11.58, 14.11), (18.51, 21.91), (23.41, 25.16), (29.76, 33.65), (35.85, 39.22),
    (40.52, 42.63), (45.03, 48.45), (49.45, 51.99), (53.59, 55.73), (57.93, 61.7), (64.1, 69.52), (72.42, 75.52),
]  # fmt: skip
FEED, SPILLS, STILL, TURNS, DESK, WORKS, ONE, PHONE, OPENS, CLOSES, NAME = 5.98, 11.4, 17.2, 23.4, 30.0, 44.31, 51.1, 57.8, 64.2, 70.2, 72.3

E_ = (40, (52, 56, 59, 64, 66), (59, 64, 66, 68, 71, 76))
A = (45, (45, 52, 57, 61, 64), (61, 64, 69, 71, 73, 76))
B = (35, (47, 54, 59, 63, 66), (59, 63, 66, 71, 75, 78))
Cm = (37, (49, 56, 61, 64, 68), (61, 64, 68, 71, 73, 76))
Fm = (42, (54, 57, 61, 64, 68), (57, 61, 66, 69, 73, 76))

score = Score(LONG)

# One question, and quiet around it.
score.chord(0, 6, Cm[1][:3], 0.15, 0.45, 2.0)
for at, note in [(0.4, 68), (1.3, 73), (2.6, 71), (4.6, 68)]:
    score.soft.add(at, piano(note, 0.36, 4.5), 0.42, 0)

# The feed: the same three notes, always sooner, never arriving.
at, n = FEED, 0
while at < STILL:
    x = (at - FEED) / (STILL - FEED)
    note = (68, 73, 76)[n % 3] + (12 if x > 0.55 and n % 6 > 2 else 0)
    score.soft.add(at, pluck(note, 0.7 + x), 0.05 + 0.05 * x, 0.6 * np.sin(n * 2.4))
    if n % 2 == 0:
        score.soft.add(at, piano(note - 12, 0.24 + 0.1 * x, 1.6), 0.24, -0.6 * np.sin(n * 2.4))
    at, n = at + 0.46 - 0.3 * np.sin(np.pi * min(1, x * 1.05) / 2), n + 1
for at, lasts, harmony, loud in [(FEED, 5.4, Cm, 0.15), (SPILLS, 3.0, Fm, 0.2), (SPILLS + 3.0, 2.9, Cm, 0.27)]:
    score.chord(at, lasts, harmony[1], loud, 0.6, 1.4, 1.2)

# It stops. Night, and one low chord.
score.chord(STILL, 5.8, Cm[1][:3], 0.15, 0.35, 1.0)
score.low.add(STILL + 0.2, bass(37, 5), 0.08)
for at, note in [(18.0, 68), (20.2, 64), (21.9, 61)]:
    score.soft.add(at, piano(note, 0.32, 5), 0.42, 0)

# Everything goes back, and the room turns into morning.
for at, lasts, harmony, loud in [(TURNS - 0.2, 2.2, A, 0.22), (TURNS + 2.0, 2.2, B, 0.3), (TURNS + 4.2, 2.4, B, 0.38)]:
    score.chord(at, lasts, harmony[1], loud, 1.0, 1.2)
for i, note in enumerate((52, 56, 59, 64, 66, 68, 71, 73, 76, 78, 80)):
    score.soft.add(TURNS + 0.4 + i * 0.56, piano(note, 0.3 + 0.02 * i, 5), 0.43, -0.4 + 0.08 * i)
score.dry.add(TURNS, air(6.8, 150, 650, swell), 0.05)


def bars(start, end, road, much):
    """Music that walks: one chord a bar."""
    bar = (end - start) / len(road)
    for n, harmony in enumerate(road):
        at = start + n * bar
        score.chord(at - 0.15, bar, harmony[1], 0.17 + 0.14 * much, 0.7 + 0.4 * much, 0.7)
        score.low.add(at, bass(harmony[0], bar - 0.05), 0.06 + 0.09 * much)
        for step in range(8):
            note = harmony[2][(0, 3, 2, 4, 1, 3, 5, 2)[step]]
            score.soft.add(at + step * bar / 8 + rng.uniform(-0.006, 0.01), piano(note, 0.24 + 0.18 * much, 3), 0.32, 0.45 * np.sin(step * 1.9))


bars(DESK, WORKS, (E_, A, E_, Fm, B), 0.45)
bars(WORKS, ONE, (E_, A), 0.75)
bars(ONE, PHONE, (Cm, A), 0.55)
bars(PHONE, OPENS, (E_, B), 0.75)
bars(OPENS, CLOSES, (A, Fm), 0.65)
score.chord(CLOSES, 2.1, B[1], 0.28, 0.8, 0.8)
for at, note in [(WORKS, 76), (WORKS + 0.15, 80), (WORKS + 0.3, 83)]:
    score.soft.add(at, piano(note, 0.45, 4), 0.42, 0.2)
for at, note in [(OPENS, 73), (65.26, 76), (66.34, 80)]:
    score.soft.add(at, piano(note, 0.48, 5), 0.42, (at - 65.26) * 0.4)

score.chord(NAME - 0.1, 5, E_[1], 0.34, 1.0, 0.6)
score.low.add(NAME, bass(40, 5), 0.18)
for late, note, loud in [(0, 52, 0.6), (0, 64, 0.5), (0.02, 76, 0.6), (2.6, 71, 0.4), (3.2, 76, 0.4), (3.8, 80, 0.36)]:
    score.soft.add(NAME + late, piano(note, loud, 6), 0.52, 0.1)

# The place itself, only just heard: cards of paper, keys, fingers on glass, wood.


def paper():
    return air(0.4, 700, 3800, lambda x: np.exp(-x * 5) * np.minimum(1, x * 12))


def key():
    return air(0.05, 900, 3200, lambda x: np.exp(-x * 8))


def typing(start, end, count, loud, side):
    for at in np.linspace(start, end, count) + rng.uniform(-0.03, 0.03, count):
        score.near.add(at, key(), loud * rng.uniform(0.7, 1.2), side)


for at in 12.1 + 4.2 * np.sort(rng.uniform(0, 1, 34)) ** 0.7:
    score.dry.add(at, paper(), rng.uniform(0.012, 0.03), rng.uniform(-0.8, 0.8))
for at in 22.5 + 2.4 * np.sort(rng.uniform(0, 1, 26)):
    score.dry.add(at, paper()[::-1], rng.uniform(0.012, 0.026), rng.uniform(-0.6, 0.6))
typing(2.7, 4.2, 20, 0.014, 0)
typing(30.46, 33.31, 40, 0.026, -0.2)
typing(37.5, 39.6, 30, 0.018, -0.2)
typing(56.32, 57.17, 14, 0.024, 0)
for at in (36.25, 36.5, 36.75, 37.0, 37.25):
    score.dry.add(at, pluck(83, 0.4) * np.exp(-seconds(1.1) * 14), 0.045, -0.3)
for at in (19.67, 20.77):
    score.near.add(at, piano(45, 0.4, 0.4) * np.exp(-seconds(0.4) * 18), 0.3, 0.05)
for at in (33.81, 40.59, 41.27, 42.0, 42.77, 44.72, 62.1):
    score.near.add(at, tap(), 0.18, 0.4 if at > 60 else -0.1)
score.dry.add(63.4, air(1.5, 120, 520, swell), 0.05, -0.1)

score.save("make-it-yours", VOICE, through=[(1100, STILL, TURNS + 0.6)])
