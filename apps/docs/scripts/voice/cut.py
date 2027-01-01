import difflib
import json
import os
import re
import subprocess
import sys
import wave

import numpy as np
import whisper

from breath import without_breaths

FRAME = 0.02
LONGEST_TAIL = 0.6


def plain(word):
    word = word.lower().replace("’", "").replace("std-toolkit", "stdtoolkit")
    return re.sub(r"[^a-z0-9]", "", word)


def listen(model, path):
    heard = model.transcribe(
        path,
        language="en",
        word_timestamps=True,
        condition_on_previous_text=False,
        fp16=False,
    )
    return [word for part in heard["segments"] for word in part["words"]]


def match(wanted, heard):
    at = {}
    pairs = difflib.SequenceMatcher(None, wanted, heard, autojunk=False)
    for kind, a, b, c, d in pairs.get_opcodes():
        for i in range(b - a):
            if kind == "equal":
                at[a + i] = c + i
            elif d > c:
                at[a + i] = min(d - 1, c + i)
    return at


def quietest(quiet, start, end):
    best, run = (0, (start + end) // 2), 0
    for i in range(start, end + 1):
        run = run + 1 if i < len(quiet) and quiet[i] else 0
        if run > best[0]:
            best = (run, i - run // 2)
    return best[1] * FRAME


def save(path, start, length, to):
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(length)]
        + ["-i", path, "-af", "loudnorm=I=-18:TP=-2", "-ar", "24000", "-ac", "1"]
        + ["-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", to],
        check=True,
    )


def is_whole(model, path, words):
    heard = [plain(word["word"]) for word in listen(model, path)]
    wanted = [plain(word) for word in words]
    if not heard or len(heard) > len(wanted) + 3:
        return False
    return heard[-1] == wanted[-1] and heard[0][:2] == wanted[0][:2]


def main(path, lines_path, folder):
    model = whisper.load_model(
        "small.en", download_root=os.environ.get("WHISPER_MODELS")
    )
    lines = json.load(open(lines_path))
    words = [line["says"].split() for line in lines]
    heard = listen(model, path)
    flat = [(i, plain(word)) for i, line in enumerate(words) for word in line]
    at = match([word for _, word in flat], [plain(w["word"]) for w in heard])
    mine = [[k for k, (i, _) in enumerate(flat) if i == n] for n in range(len(lines))]

    sound = wave.open(path)
    rate = sound.getframerate()
    samples = np.frombuffer(sound.readframes(sound.getnframes()), np.int16)
    samples = without_breaths(samples.astype(float), rate)
    clean = f"{path}.clean.wav"
    with wave.open(clean, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(samples.astype(np.int16).tobytes())
    step = int(rate * FRAME)
    loud = np.array(
        [
            np.sqrt((samples[i : i + step] ** 2).mean())
            for i in range(0, len(samples) - step, step)
        ]
    )
    quiet = loud < max(90, np.percentile(loud, 90) * 0.03)

    def edge(keys, side):
        return next(heard[at[k]][side] for k in keys if k in at)

    cuts = [0.0]
    for before, after in zip(mine, mine[1:]):
        end, start = edge(reversed(before), "end"), edge(after, "start")
        cuts.append(quietest(quiet, int((end - 0.25) / FRAME), int((start + 0.3) / FRAME)))
    cuts.append(len(samples) / rate)

    told = []
    for n, line in enumerate(lines):
        first, last = int(cuts[n] / FRAME), min(len(quiet), int(cuts[n + 1] / FRAME))
        on = [i for i in range(first, last) if not quiet[i]]
        start = max(cuts[n], on[0] * FRAME - 0.06)
        spoken = edge(reversed(mine[n]), "end")
        end = min(cuts[n + 1], on[-1] * FRAME + 0.16, spoken + LONGEST_TAIL)
        times, known = [], 0
        for k in mine[n]:
            known = max(0, round(heard[at[k]]["start"] - start, 2)) if k in at else known
            times.append(known)
        to = os.path.join(folder, line["clip"])
        save(clean, start, end - start, to)
        if not is_whole(model, to, words[n]):
            print("Listen to this one:", line["clip"], file=sys.stderr)
        told.append({**line, "seconds": round(end - start, 2), "at": times})
    json.dump(told, sys.stdout, ensure_ascii=False)


main(*sys.argv[1:])
