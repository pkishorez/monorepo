"""Composes the music of the film `connect`. Its times are the film's: change them together."""
import os, subprocess, tempfile
import numpy as np, soundfile as sf

RATE = 48000
DIMS, RISES, STARTS, TICKS, ENDS = 7.75, 8.45, 12.39, 21.02, 54.54
MAKES = 45.05
TAPS = (18.2, 23.5, 25.7, 27.75, 36.1, 37.2)
BARS = 16
BAR = (ENDS - STARTS) / BARS
LONG = 62.9
VOICE = [
    (1.8, 5.45), (5.8, 8.05), (8.95, 10.49), (12.39, 13.87), (14.37, 18.0), (20.6, 22.8), (25.4, 27.0),
    (29.26, 30.2), (34.2, 35.9), (43.67, 46.5), (49.1, 52.85), (54.54, 57.8),
]  # fmt: skip
rng = np.random.default_rng(3)
total = int(LONG * RATE)


def seconds(lasts):
    return np.arange(int(lasts * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


class Bus:
    def __init__(self):
        self.wave = np.zeros((total, 2))

    def add(self, at, sound, loud=1.0, side=0.0):
        """`side` goes from -1, left, to 1, right."""
        a = max(0, int(at * RATE))
        sound = sound[: max(0, total - a)]
        angle = (side + 1) * np.pi / 4
        self.wave[a : a + len(sound), 0] += sound * loud * np.cos(angle)
        self.wave[a : a + len(sound), 1] += sound * loud * np.sin(angle)


def pad(note, lasts, open_=1.0, rise=1.2, fall=1.6):
    """Several slightly different strings on one note, their brightness slowly breathing."""
    t = seconds(lasts + fall)
    breath = 0.75 + 0.25 * np.sin(2 * np.pi * t / (lasts + fall) - np.pi / 2)
    out = np.zeros(len(t))
    for cents in (-7, 0, 6):
        f = hz(note) * 2 ** (cents / 1200)
        phase = rng.uniform(0, 6.28)
        for k in range(1, 12):
            if f * k > 9000:
                break
            tone = np.exp(-f * k / (900 * open_ * breath))
            out += np.sin(2 * np.pi * f * k * t + phase * k) / k * tone
    shape = np.minimum(1, t / rise) ** 1.5 * np.minimum(1, np.maximum(0, (lasts + fall - t) / fall)) ** 1.5
    return out * shape / 3


def piano(note, loud=1.0, lasts=4.5):
    """A felt piano: a soft hammer, and high tones that fade first."""
    t = seconds(lasts)
    f = hz(note)
    out = np.zeros(len(t))
    for k, part in enumerate((1, 0.42, 0.2, 0.1, 0.05, 0.025), 1):
        pitch = f * k * np.sqrt(1 + 0.0004 * k * k)
        out += part * loud ** (k * 0.35) * np.sin(2 * np.pi * pitch * t) * np.exp(-t * (0.8 + 0.6 * k) * (f / 330) ** 0.4)
    felt = np.convolve(rng.standard_normal(int(0.03 * RATE)), np.ones(40) / 40, "same") * np.exp(-seconds(0.03) * 160)
    out[: len(felt)] += felt * 0.12
    end = np.minimum(1, (lasts - t) / 0.4)
    return out * np.minimum(1, t / 0.007) * end * loud


def pluck(note, bright=1.0):
    t = seconds(1.1)
    f = hz(note)
    out = sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (4 + 5 * k / bright)) for k in range(1, 7))
    return out * np.minimum(1, t / 0.004)


def bass(note, lasts):
    t = seconds(lasts)
    f = hz(note)
    out = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.1 * np.sin(6 * np.pi * f * t)
    return out * np.minimum(1, t / 0.03) * np.minimum(1, (lasts - t) / 0.12)


def air(lasts, low, high, shape):
    t = seconds(lasts)
    pitch = np.fft.rfftfreq(len(t), 1 / RATE)
    noise = np.fft.rfft(rng.standard_normal(len(t)))
    band = np.exp(-(np.log((pitch + 1) / np.sqrt(low * high)) ** 2) / (2 * (np.log(high / low) / 2) ** 2))
    wave = np.fft.irfft(noise * band, len(t))
    return wave / np.max(np.abs(wave)) * shape(np.linspace(0, 1, len(t)))


def bell(x):
    return np.sin(np.pi * x) ** 2



# D major. Each chord: its bass, its strings, and the notes that ripple over it.
D = (38, (50, 57, 62, 66, 69), (62, 66, 69, 74, 76, 78))
F = (42, (50, 57, 62, 66, 69), (62, 66, 69, 74, 76, 81))
A = (45, (49, 57, 61, 64, 69), (61, 64, 69, 73, 76, 81))
B = (35, (47, 54, 62, 66, 69), (62, 66, 71, 74, 78, 81))
G = (43, (43, 55, 59, 62, 66), (62, 67, 71, 74, 78, 79))
E = (40, (52, 55, 59, 62, 66), (64, 67, 71, 74, 78, 79))

strings, soft, low, dry = Bus(), Bus(), Bus(), Bus()


def chord(at, lasts, harmony, loud, open_=1.0, rise=1.2):
    for i, note in enumerate(harmony[1]):
        strings.add(at, pad(note, lasts, open_, rise, 2.4), loud, (i % 2 * 2 - 1) * 0.15 * i)


# At home: a few notes in a large room. When the screen goes dark, almost nothing is left.
chord(0, 4.4, D, 0.26, 0.6, 2.4)
chord(4.6, 2.6, G, 0.2, 0.5, 1.6)
for at, note, loud in [
    (0.35, 74, 0.5), (0.95, 69, 0.36), (1.55, 78, 0.5), (3.4, 76, 0.34), (5.0, 71, 0.4), (6.2, 74, 0.36),
    (DIMS + 0.05, 59, 0.42), (DIMS + 0.05, 47, 0.4),
]:  # fmt: skip
    soft.add(at, piano(note, loud, 6), 0.55, 0.12)

# The phone comes up, and the music with it.
strings.add(RISES, pad(57, 3.6, 0.9, 3.4, 1.0), 0.32)
strings.add(RISES, pad(64, 3.6, 0.9, 3.4, 1.0), 0.26, 0.3)
for i, note in enumerate((57, 62, 64, 69, 74)):
    soft.add(RISES + 0.35 + i * 0.68, piano(note, 0.34 + 0.05 * i, 5), 0.5, -0.3 + 0.15 * i)

# From here on it breathes in bars. The story decides how full each one is.
road = [D, F, G, A, B, G, D, A, G, D, E, G, D, B, G, A]
full = [0.5, 0.45, 0.4, 0.5, 0.6, 0.65, 0.75, 0.7, 0.4, 0.55, 0.6, 0.4, 0.5, 0.75, 1.0, 0.9]
for n, (harmony, much) in enumerate(zip(road, full)):
    at = STARTS + n * BAR
    chord(at - 0.15, BAR, harmony, 0.2 + 0.16 * much, 0.7 + 0.6 * much, 0.7)
    low.add(at, bass(harmony[0], BAR - 0.05), 0.07 + 0.11 * much)
    for step in range(8):
        note = harmony[2][(0, 2, 3, 1, 4, 2, 5, 3)[step]]
        swell = 0.8 + 0.2 * np.sin(np.pi * step / 7)
        late = rng.uniform(-0.008, 0.012)
        soft.add(at + step * BAR / 8 + late, piano(note, 0.24 + 0.22 * much, 3.2), 0.34 * swell, 0.45 * np.sin(step * 1.9))
        if much >= 0.65:
            soft.add(at + (step + 0.5) * BAR / 8, pluck(note + 12, 0.8), 0.035 * much, -0.5 * np.sin(step * 1.9))

# One slow tune, where nobody speaks.
for bar, note, loud in [
    (2.0, 78, 0.5), (2.5, 76, 0.45), (4.4, 78, 0.5), (7.0, 81, 0.5), (7.5, 76, 0.42),
    (9.4, 81, 0.55), (10.0, 79, 0.5), (10.5, 78, 0.5), (11.0, 74, 0.55), (15.5, 85, 0.4),
]:  # fmt: skip
    soft.add(STARTS + bar * BAR, piano(note, loud, 6), 0.5, 0.1)

# The name. It comes home, and rings out.
chord(ENDS - 0.1, 5.2, D, 0.36, 1.1, 0.6)
low.add(ENDS, bass(38, 5), 0.2)
for late, note, loud in [(0, 50, 0.6), (0, 62, 0.5), (0.02, 74, 0.6), (3.5, 69, 0.4), (4.1, 74, 0.4), (4.7, 78, 0.42), (5.3, 81, 0.36)]:
    soft.add(ENDS + late, piano(note, loud, 7), 0.52, 0.1)

# What is touched is also heard, but only just.
for at in TAPS:
    dry.add(at, piano(86, 0.4, 0.5) * np.exp(-seconds(0.5) * 16), 0.2)
dry.add(TICKS, piano(81, 0.5, 0.9) * np.exp(-seconds(0.9) * 7), 0.24, 0.35)
dry.add(TICKS + 0.18, piano(86, 0.5, 1.1) * np.exp(-seconds(1.1) * 6), 0.24, -0.35)
for i, note in enumerate((74, 78, 69, 81, 86, 83, 90)):
    dry.add(MAKES + 0.12 + i * 0.17, piano(note, 0.45, 1.6) * np.exp(-seconds(1.6) * 3.5), 0.2, 0.6 * np.sin(i * 2.1))
# The air as the camera travels.
for at, lasts, loud in [(5.6, 3, 0.03), (10.1, 2.4, 0.045), (23.7, 2.2, 0.045), (28.2, 1.7, 0.06), (32.7, 2.4, 0.05), (41.5, 2.6, 0.05), (47.5, 2.8, 0.05), (52.9, 2.2, 0.05)]:
    dry.add(at, air(lasts, 160, 700, bell), loud)

# One large, warm hall for all of it.
t = seconds(3.6)
hall = np.stack([rng.standard_normal(len(t)) for _ in range(2)], 1) * np.exp(-t * 1.9)[:, None]
pitch = np.fft.rfftfreq(len(t), 1 / RATE)
hall = np.fft.irfft(np.fft.rfft(hall, axis=0) * (1 / (1 + (pitch / 2600) ** 2) * (1 - np.exp(-pitch / 160)))[:, None], len(t), axis=0)
hall /= np.sqrt(np.sum(hall**2, 0))


def ring(wave):
    size = total + len(t)
    late = int(0.025 * RATE)
    wet = np.fft.irfft(np.fft.rfft(wave, size, axis=0) * np.fft.rfft(hall, size, axis=0), size, axis=0)
    return np.concatenate([np.zeros((late, 2)), wet])[:total]


now = np.arange(total) / RATE
mix = strings.wave * 0.7 + ring(strings.wave) * 0.5 + soft.wave * 0.75 + ring(soft.wave) * 0.65 + low.wave + dry.wave + ring(dry.wave) * 0.6

quiet = np.ones(total)
for a, b in VOICE:
    quiet = np.minimum(quiet, 1 - 0.5 * np.clip((now - a + 0.35) / 0.35, 0, 1) * np.clip((b + 0.6 - now) / 0.6, 0, 1))
mix *= quiet[:, None]
mix *= np.clip((LONG - now) / 3.5, 0, 1)[:, None] ** 1.3
mix = np.tanh(mix / np.max(np.abs(mix)) * 1.1)
with tempfile.TemporaryDirectory() as room:
    wav = os.path.join(room, "score.wav")
    sf.write(wav, mix * 0.8, RATE)
    out = os.path.join(os.path.dirname(__file__), "../films/sounds/connect-score.m4a")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-c:a", "aac", "-b:a", "192k", out], check=True)
