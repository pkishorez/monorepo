---
'@kestack/plugin-voice': patch
---

**Minor**

- A new plugin: `Voice`, a voice recorded and written down on the device. `record` gives a note whose `changes` carry its length, its loudness and its words as they are spoken, and end once the last word is written.
- Recordings are kept: `notes` lists them, plays one, writes down what is still missing, and removes one. A note can carry marks at moments of it.
- On iOS 26 and later Apple's own engine finds the words. Everywhere else TinyASR does, in the page, offline after its first 35 MB download. English only.
- `@kestack/plugin-voice/fake` is the same service for a Kabuki FakeWorld.
