"""Speaks lines with Kokoro, on this machine. Takes [{voice, speed, text, file}] on stdin, writes a wav for each, prints the seconds of each and when its words begin."""
import json, os, sys
import numpy as np, onnx, onnxruntime, soundfile as sf
from kokoro_onnx import Kokoro

models = os.path.expanduser("~/.cache/kokoro/")

# The model knows how long each sound lasts, but only tells when it is asked to.
model = onnx.load(models + "kokoro-v1.0.onnx")
lasts = next(node.output[0] for node in model.graph.node if node.name == "/encoder/Clip")
model.graph.node.append(onnx.helper.make_node("Identity", [lasts], ["duration"]))
model.graph.output.append(onnx.helper.make_empty_tensor_value_info("duration"))
session = onnxruntime.InferenceSession(model.SerializeToString())
session._model_path = models + "kokoro-v1.0.onnx"
kokoro = Kokoro.from_session(session, models + "voices-v1.0.bin")


def words_at(text, spoken):
    """When each word begins. Some short words are spoken as one, and then share the time."""
    groups, fresh = [], True
    for sound in spoken:
        if sound.phoneme == " ":
            fresh = True
        elif fresh:
            groups.append([sound.start, sound.end])
            fresh = False
        else:
            groups[-1][1] = sound.end
    words = text.split()
    if len(groups) == len(words):
        return [start for start, _ in groups]
    alone = [len(kokoro.tokenizer.phonemize(word, "en-us").strip()) for word in words]
    ends = np.cumsum([0, *alone]) / sum(alone)
    sounds = np.cumsum([0, *(1 for _ in spoken)]) / len(spoken)
    starts = [*(sound.start for sound in spoken), spoken[-1].end]
    return [float(np.interp(end, sounds, starts)) for end in ends[:-1]]


said = []
for line in json.load(sys.stdin):
    lang = "en-gb" if line["voice"].startswith("b") else "en-us"
    sound, rate, spoken = kokoro.create_timed(
        line["text"], voice=line["voice"], speed=line["speed"], lang=lang, sentence_pause=0, clause_pause=0
    )
    loud = np.flatnonzero(np.abs(sound) > 2e-3)
    sound = sound[loud[0] : loud[-1] + 1]
    sf.write(line["file"], sound, rate)
    words = [round(max(0, at - loud[0] / rate), 2) for at in words_at(line["text"], spoken)]
    said.append({"seconds": round(len(sound) / rate, 3), "words": words})
print(json.dumps(said))
