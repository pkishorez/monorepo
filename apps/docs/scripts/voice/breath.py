import numpy as np

FRAME = 0.01
BELOW_SPEECH = 18
NEAR_SILENCE = 40
DIP = 33
FINAL_CONSONANT = 0.08
SHORTEST_PAUSE = 0.25
LONGEST_ENDING = 0.2
LONGEST_OPENING = 0.12
FADE = 0.02


def runs(mask):
    edges = np.flatnonzero(np.diff(np.concatenate([[0], mask.astype(int), [0]])))
    return list(zip(edges[::2], edges[1::2]))


def ending(dips, start, end):
    longest = round(LONGEST_ENDING / FRAME)
    short = round(FINAL_CONSONANT / FRAME)
    stop = next((i for i in range(start, end) if dips[i]), end)
    if stop - start >= longest:
        return start + longest
    for a, b in runs(~dips[stop:end]):
        if a <= short and b - a <= short:
            return stop + b
        break
    return stop


def pauses(samples, rate):
    step = int(rate * FRAME)
    power = [
        (samples[i : i + step] ** 2).mean()
        for i in range(0, len(samples) - step, step)
    ]
    level = 10 * np.log10(np.convolve(power, np.ones(3) / 3, "same") + 1e-9)
    speech = np.percentile(level, 90)
    words = [
        run for run in runs(level > speech - BELOW_SPEECH) if run[1] - run[0] >= 3
    ]
    hushed = level < speech - NEAR_SILENCE
    gaps = [(0, words[0][0])]
    gaps += [(end, start) for (_, end), (start, _) in zip(words, words[1:])]
    gaps += [(words[-1][1], len(level))]
    for start, end in gaps:
        if (end - start) * FRAME < SHORTEST_PAUSE and start > 0:
            continue
        first, last = start, end
        if start > 0:
            first = ending(level < speech - DIP, start, end)
        while last < len(level) and last > first and not hushed[last - 1]:
            if (end - last) * FRAME >= LONGEST_OPENING:
                break
            last -= 1
        if last > first:
            yield first * step, len(samples) if last == len(level) else last * step


def without_breaths(samples, rate):
    gain = np.ones(len(samples))
    for start, end in pauses(samples, rate):
        gain[start:end] = 0
    fade = int(rate * FADE)
    smooth = np.convolve(np.pad(gain, fade, "edge"), np.ones(fade) / fade, "same")
    return samples * smooth[fade:-fade]
