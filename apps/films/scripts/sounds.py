"""Makes the quiet sounds a film uses beside its landings. Run it again only to change one."""
import os
import numpy as np, soundfile as sf

RATE = 48000
out = os.path.join(os.path.dirname(__file__), "../films/sounds")
rng = np.random.default_rng(7)


def seconds(lasts):
    return np.arange(int(lasts * RATE)) / RATE


def note(hz, lasts, fades, bright=0.18):
    t = seconds(lasts)
    wave = np.sin(2 * np.pi * hz * t) + bright * np.sin(4 * np.pi * hz * t) * np.exp(-t * 14)
    return wave * np.exp(-t / fades) * np.minimum(1, t / 0.006)


def air(lasts, low, high, shape):
    """Soft wind between two pitches, as loud as `shape` says over time."""
    t = seconds(lasts)
    share = np.linspace(-0.5, 0.5, len(t))
    pitch = np.fft.rfftfreq(len(t), 1 / RATE)
    noise = np.fft.rfft(rng.standard_normal(len(t)))
    band = np.exp(-(np.log((pitch + 1) / np.sqrt(low * high)) ** 2) / (2 * (np.log(high / low) / 2) ** 2))
    return np.fft.irfft(noise * band, len(t)) * shape(share + 0.5)


def after(*parts):
    long = max(int(at * RATE) + len(sound) for at, sound in parts)
    whole = np.zeros(long)
    for at, sound in parts:
        whole[int(at * RATE) :][: len(sound)] += sound
    return whole


def bell(x):
    return np.sin(np.pi * x) ** 2


def rising(x):
    return x**2 * np.minimum(1, (1 - x) * 8)


def tick(hz):
    t = seconds(0.03)
    return np.sin(2 * np.pi * hz * t) * np.exp(-t * 260)


def pop():
    t = seconds(0.16)
    return np.sin(2 * np.pi * (240 * t + 1400 * t**2)) * np.exp(-t * 34) * np.minimum(1, t / 0.004)


sounds = {
    # something is there
    "pop": pop(),
    # something slides along
    "slide": air(0.85, 300, 1100, bell),
    # something is lifted away
    "lift": air(0.4, 500, 1800, rising),
    # the answer is there
    "answer": after((0, note(659.26, 0.7, 0.16)), (0.09, note(987.77, 0.9, 0.24))),
    # words appear
    "words": after(*[(0.055 * i, tick(hz) * loud) for i, (hz, loud) in enumerate([(1500, 0.7), (1720, 0.9), (1440, 0.6), (1650, 1), (1560, 0.5)])]),
}
for name, wave in sounds.items():
    sf.write(os.path.join(out, f"{name}.flac"), wave / np.max(np.abs(wave)) * 0.7, RATE)
