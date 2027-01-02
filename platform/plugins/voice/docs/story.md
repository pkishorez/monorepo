# Story

```
microphone ─► Capture ─► the sound, kept ─► writer ─► Engine ─► words
                 │                            │
                 └── how long, how loud ──────┴─► note.changes ─► the app

src/contract/             what a Capture and an Engine answer, and the native plugin
src/service/              the Voice service
  over-capture.ts         a Note from start to end, over any Capture
  writer.ts               gives an Engine the sound part by part, and keeps the words
  native.ts               a Capture and an Engine over the native plugin
  browser/                a Capture over a page's microphone
  tiny-asr/               an Engine in a Worker
  shared/                 the sound's numbers, and the one database
  fake.ts                 the Fake, on the Effect Clock
ios/                      Capture: AVAudioEngine. AppleSpeech: SpeechTranscriber
android/                  a foreground service with an AudioRecord
```

There is one way from a microphone to words. A platform brings only a Capture,
and an Engine when it has one.

**The sound comes first.** A Capture keeps it before anything reads it, and the
writer reads only what is kept. So words can fall behind, fail or be asked for
again, and nothing spoken is lost.

**A Note begins with its first sound.** A Capture may say it has started before
the microphone gives anything, so `over-capture.ts` waits for the first frame,
the same on every platform. What pauses it before then is asked to go on.

**One Engine at a time, and one Note at a time.** An Engine holds a large model.
The writer starts with the best Engine. When one fails, the next goes on from
the last settled word, not from the start.

**The app is asked for nothing in between.** While a Note is live its length,
state and loudness are read every 80 ms, from memory. Words are asked for five
times a second, and each part of the sound is given once.

## Where a change goes

| A change like this                       | goes here                                |
| ---------------------------------------- | ---------------------------------------- |
| What an app can do with a Note           | `service/voice.ts` and `over-capture.ts` |
| When words are asked for, or tried again | `service/writer.ts`                      |
| Another language or model                | `service/tiny-asr/`                      |
| How a platform records                   | `browser/`, `ios/` or `android/`         |

## What the code cannot say

- **A browser may hold an AudioContext back until the page captures.** Its `resume`
  then never answers, so it is asked only once the microphone is there.
- **The worklet, the Worker and the wasm start from a `data:` or `blob:` URL**
  as well as from a file. Connect's UI is one file loaded from a `blob:` URL,
  and must carry them inside it. They add about 430 KB to it, gzipped.
- **Only one TinyASR program is shipped**, the plain build of `c2e03f26`. The
  `relaxed` one is about a quarter faster and would cost as much again.
- **One tab records at a time**, held by a web lock. Another tab sees the Note
  and leaves it alone.
