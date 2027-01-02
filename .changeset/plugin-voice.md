---
'@kestack/plugin-voice': patch
---

**Minor**

- A new plugin: `Voice`, a voice recorded and written down on the device. `record` gives a note whose `changes` carry its length, its loudness and its words as they are spoken, and end once the last word is written.
- `record` answers once the first sound is in, and can be interrupted until then. It fails when the microphone does not start within 8 seconds, or 20 where the person may still have to allow it and on an iPhone, or gives no sound for 8 more. The microphone is let go, and nothing of it is kept. An `id` of your own names the note before it exists.
- `stop`, `pause` and `resume` fail within seconds on a phone that no longer answers, and the words heard until then stay.
- Recordings are kept: `notes` lists them, plays one, writes down what is still missing, and removes one. A note can carry marks at moments of it, and has an owner: `notes.keepOnly` removes those of everyone else, for when someone signs out.
- A phone call pauses a recording on an iPhone, and other headphones change nothing. On Android it ends with the app.
- On iOS 26 and later Apple's own engine finds the words. Everywhere else TinyASR does, in the page, offline after its first 35 MB download. English only.
- `@kestack/plugin-voice/fake` is the same service for a Kabuki FakeWorld.
