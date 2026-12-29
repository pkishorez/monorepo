"""Cuts one long take into its lines. Takes {take, lines: [{text, file}]} on stdin, writes a wav for each line, prints the seconds of each and when its words begin."""
import difflib, json, re, sys
import numpy as np, soundfile as sf
from faster_whisper import WhisperModel

job = json.load(sys.stdin)
sound, rate = sf.read(job["take"])
if sound.ndim > 1:
    sound = sound.mean(1)


def plain(word):
    return re.sub(r"[^a-z0-9]", "", word.lower())


segments, _ = WhisperModel("small.en", compute_type="int8").transcribe(
    job["take"], word_timestamps=True, language="en",
    initial_prompt=" ".join(line["text"] for line in job["lines"]),
)
heard = [word for segment in segments for word in segment.words]
script = [(i, word) for i, line in enumerate(job["lines"]) for word in line["text"].split()]
match = difflib.SequenceMatcher(None, [plain(w) for _, w in script], [plain(w.word) for w in heard], autojunk=False)
at = {a + k: (heard[b + k].start, heard[b + k].end) for a, b, size in match.get_matching_blocks() for k in range(size)}
missing = [n for n in range(len(script)) if n not in at]
if missing:
    print("Heard", " ".join(w.word.strip() for w in heard), file=sys.stderr)
if len(missing) > len(script) / 10:
    sys.exit(f"Did not hear {[script[n][1] for n in missing]}")
for n in missing:
    a, b = max(m for m in at if m < n), min(m for m in at if m > n)
    unmatched = [w for w in heard if at[a][1] <= w.start and w.end <= at[b][0] + 0.01]
    start = unmatched[0].start if unmatched else at[a][1]
    end = unmatched[-1].end if unmatched else at[b][0]
    share = (end - start) / (b - a - 1)
    at[n] = (start + share * (n - a - 1), start + share * (n - a))

step = int(rate * 0.01)
loud = np.sqrt(np.convolve(sound**2, np.ones(step) / step, "same"))
quiet = np.max(loud) * 0.012
ranges = []
for i in range(len(job["lines"])):
    own = [at[n] for n, (line, _) in enumerate(script) if line == i]
    ranges.append((own[0][0], own[-1][1], [start for start, _ in own]))

said = []
for i, (line, (start, end, words)) in enumerate(zip(job["lines"], ranges)):
    before = ranges[i - 1][1] if i else 0
    after = ranges[i + 1][0] if i + 1 < len(ranges) else len(sound) / rate
    a, b = int((before + start) / 2 * rate), int((end + after) / 2 * rate)
    heard_at = np.flatnonzero(loud[a:b] > quiet)
    a, b = max(a, a + heard_at[0] - int(0.04 * rate)), min(b, a + heard_at[-1] + int(0.12 * rate))
    part = sound[a:b].copy()
    ramp = int(0.02 * rate)
    part[:ramp] *= np.linspace(0, 1, ramp)
    part[-ramp:] *= np.linspace(1, 0, ramp)
    sf.write(line["file"], part, rate)
    said.append({"seconds": round(len(part) / rate, 3), "words": [round(max(0, w - a / rate), 2) for w in words]})
print(json.dumps(said))
