"""The instruments and the hall of every score, and how one is written to a file."""
import os
import subprocess
import tempfile

import numpy as np
import soundfile as sf

RATE = 48000
SOUNDS = os.path.join(os.path.dirname(__file__), "../../films/sounds")
rng = np.random.default_rng(3)


def seconds(lasts):
    return np.arange(int(lasts * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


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
            out += np.sin(2 * np.pi * f * k * t + phase * k) / k * np.exp(-f * k / (900 * open_ * breath))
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
    return out * np.minimum(1, t / 0.007) * np.minimum(1, (lasts - t) / 0.4) * loud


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
    """Wind, a train or the sea: noise between two pitches, `shape` from 0 to 1 over its length."""
    t = seconds(lasts)
    pitch = np.fft.rfftfreq(len(t), 1 / RATE)
    noise = np.fft.rfft(rng.standard_normal(len(t)))
    band = np.exp(-(np.log((pitch + 1) / np.sqrt(low * high)) ** 2) / (2 * (np.log(high / low) / 2) ** 2))
    wave = np.fft.irfft(noise * band, len(t))
    return wave / np.max(np.abs(wave)) * shape(np.linspace(0, 1, len(t)))


def swell(x):
    return np.sin(np.pi * x) ** 2


def held(x):
    """In and out softly, and even between."""
    return np.minimum(1, np.minimum(x, 1 - x) * 6)


def tap():
    return piano(86, 0.4, 0.5) * np.exp(-seconds(0.5) * 16)


def darker(wave, above, start, end, soft=0.7):
    """The same music between two moments as if heard through a wall."""
    pitch = np.fft.rfftfreq(len(wave), 1 / RATE)
    dull = np.fft.irfft(np.fft.rfft(wave, axis=0) * (1 / (1 + (pitch / above) ** 4))[:, None], len(wave), axis=0)
    now = np.arange(len(wave)) / RATE
    much = (np.clip((now - start) / soft, 0, 1) * np.clip((end - now) / soft, 0, 1))[:, None]
    return wave * (1 - much) + dull * much


class Bus:
    def __init__(self, lasts):
        self.wave = np.zeros((int(lasts * RATE), 2))

    def add(self, at, sound, loud=1.0, side=0.0):
        """`side` goes from -1, left, to 1, right."""
        a = max(0, int(at * RATE))
        sound = sound[: max(0, len(self.wave) - a)]
        angle = (side + 1) * np.pi / 4
        self.wave[a : a + len(sound), 0] += sound * loud * np.cos(angle)
        self.wave[a : a + len(sound), 1] += sound * loud * np.sin(angle)


class Score:
    """`soft`, `strings` and `dry` stand in the hall, `low` does not, and `near` is never made `darker`."""

    def __init__(self, lasts):
        self.lasts = lasts
        self.strings, self.soft, self.low, self.dry, self.near = (Bus(lasts) for _ in range(5))

    def chord(self, at, lasts, notes, loud, open_=1.0, rise=1.2, fall=2.4):
        for i, note in enumerate(notes):
            self.strings.add(at, pad(note, lasts, open_, rise, fall), loud, (i % 2 * 2 - 1) * 0.15 * i)

    def save(self, name, voice, through=(), under=0.5):
        """`voice` is when somebody speaks, as pairs of seconds; `through` holds (above, start, end) for `darker`."""
        total = int(self.lasts * RATE)
        t = seconds(3.6)
        hall = np.stack([rng.standard_normal(len(t)) for _ in range(2)], 1) * np.exp(-t * 1.9)[:, None]
        pitch = np.fft.rfftfreq(len(t), 1 / RATE)
        keeps = 1 / (1 + (pitch / 2600) ** 2) * (1 - np.exp(-pitch / 160))
        hall = np.fft.irfft(np.fft.rfft(hall, axis=0) * keeps[:, None], len(t), axis=0)
        hall /= np.sqrt(np.sum(hall**2, 0))

        def ring(wave):
            size = total + len(t)
            wet = np.fft.irfft(np.fft.rfft(wave, size, axis=0) * np.fft.rfft(hall, size, axis=0), size, axis=0)
            return np.concatenate([np.zeros((int(0.025 * RATE), 2)), wet])[:total]

        strings, soft, low, dry = (bus.wave for bus in (self.strings, self.soft, self.low, self.dry))
        mix = strings * 0.7 + ring(strings) * 0.5 + soft * 0.75 + ring(soft) * 0.65 + low + dry + ring(dry) * 0.6
        for above, start, end in through:
            mix = darker(mix, above, start, end)
        mix = mix + self.near.wave
        now = np.arange(total) / RATE
        quiet = np.ones(total)
        for a, b in voice:
            quiet = np.minimum(quiet, 1 - under * np.clip((now - a + 0.35) / 0.35, 0, 1) * np.clip((b + 0.6 - now) / 0.6, 0, 1))
        mix *= quiet[:, None] * np.clip((self.lasts - now) / 3.5, 0, 1)[:, None] ** 1.3
        mix = np.tanh(mix / np.max(np.abs(mix)) * 1.1)
        with tempfile.TemporaryDirectory() as room:
            wav = os.path.join(room, "score.wav")
            sf.write(wav, mix * 0.8, RATE)
            out = os.path.join(SOUNDS, f"{name}-score.m4a")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-c:a", "aac", "-b:a", "192k", out], check=True)
        print(out)
