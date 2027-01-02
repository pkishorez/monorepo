# @kestack/plugin-voice

A voice recorded and written down as an Effect Layer: words as they are spoken, on the device, in browsers and in the iOS and Android apps.

## Big picture

Recording a voice and showing its words takes a microphone, a file, a speech
engine, and a loop that keeps the two together. All of it is in this package,
behind one Effect service, `Voice`. An app starts a **Note**, reads its
`changes`, and says pause, resume or stop. It runs no loop of its own.

Nothing spoken leaves the device. English only. Apple's own engine finds the
words in the app on iOS 26 and later;
[TinyASR](https://github.com/dkaraush/tinyasr) does everywhere else, and when
Apple's fails. TinyASR gets a 35 MB model the first time and works offline from
then on.

TinyASR and its model are Apache-2.0, and the Silero VAD model beside it is MIT.
TinyASR's licence is in the package, next to its program.

The sound is kept as it comes. So a Note survives a crash, and can be played,
written down later or removed through `notes`.

The words are in [CONTEXT.md](./CONTEXT.md), how the parts fit in
[docs/story.md](./docs/story.md), and what each platform does in
[docs/platforms.md](./docs/platforms.md). Why every plugin has this shape is in
[docs/plugins.md](../../../docs/plugins.md). To draw the voice, use
`VoiceField` of `@kestack/web-platform`.

## Install

```sh
pnpm add @kestack/plugin-voice @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: reaches the native plugin in the apps.
- `@kestack/web-platform`: says where the page runs.
- `effect`: the service and its methods are Effect values.
- `@kestack/kabuki`: only for `./fake`.

An iOS app says why it listens, in `NSMicrophoneUsageDescription` of its
`Info.plist`, and has `audio` in `UIBackgroundModes` to go on recording when it
is left. `cap sync` adds the rest.

## Exports

### `@kestack/plugin-voice`

| Export         | What it does                                                                         |
| -------------- | ------------------------------------------------------------------------------------ |
| `Voice`        | The service: `support`, `warm`, `record`, `current` and `notes`.                     |
| `Voice.layer`  | Provides the service with what this device has.                                      |
| `PEAK_MS`      | How many milliseconds one peak of a Wave covers.                                     |
| `NoteNow`      | Schema of a Note at one moment: state, length, Wave, words, draft and any problem.   |
| `NoteState`    | Schema of `Recording`, `Paused`, `Interrupted` and `Stopped`.                        |
| `SavedNote`    | Schema of a Note in the list: when it was made, how long it is, and its Marks.       |
| `Mark`         | Schema of a moment or a stretch of a Note, with a label and any JSON.                |
| `Wave`         | Schema of the last loudness peaks, and which peak is the first of them.              |
| `Word`         | Schema of one word and when it was spoken.                                           |
| `VoiceSupport` | Schema of `Available`, or `Unavailable` with its `reason`.                           |
| `VoiceError`   | Why something did not happen: `Refused`, `Busy` or `Failed`, and a sentence to show. |

### `@kestack/plugin-voice/fake`

| Export  | What it does                                                            |
| ------- | ----------------------------------------------------------------------- |
| `voice` | The Fake of `Voice` for a Kabuki FakeWorld, with a voice that it plays. |

## Usage

### Write down what someone says

```ts
import { Voice } from '@kestack/plugin-voice';
import { Effect, Stream } from 'effect';

const dictate = Effect.gen(function* () {
  const voice = yield* Voice;
  const note = yield* voice.record({ owner: 'ada' });
  yield* Effect.forkScoped(voice.warm);
  yield* Stream.runForEach(note.changes, ({ words, draft }) =>
    show([...words, ...draft].map(({ text }) => text).join(' ')),
  );
});
```

- `record` asks for the microphone, and fails with `Refused` when the person
  says no. It answers once the first sound is in, so the person can be told to
  speak then. A microphone that does not start within 8 seconds,
  or gives no sound for 8 more, fails it. Where the person may still have to
  allow it, and on an iPhone, which does not say, it has 20 seconds to start.
  Interrupting it lets the microphone go. `owner` says whose Note it is. The
  Note stops when its Scope closes, or with `note.stop`.
- `stop`, `pause` and `resume` fail within seconds when the phone no longer
  answers. The words in `changes` stay, and the Note goes on, or ends, once it
  answers again.
- `id`, a new UUID, names the Note before it exists, so it can be removed
  however `record` ended. Without it the Note makes its own.
- `words` are settled. `draft` may still change.
- `changes` ends once the last word is written, which is a moment after `stop`.
- `preparing` is a percentage while the speech model is fetched. `problem` is
  set when the words could not be found; the sound is kept all the same.

### Mark what was pointed at

```ts
const mark = yield * note.beginMark;
const points = yield * collectStroke;
yield * mark.end('Drawing', { image: 'landscape', points });
```

- `point` instead of `end` keeps a moment, without a length.
- Time is measured in recorded sound, so a pause takes none.
- Keep positions as fractions, so they still fit when the view changes size.

### Go back to a Note

```ts
const [latest] = yield * voice.notes.list;
const { url, peaks } = yield * voice.notes.playback(latest.id);
yield * Stream.runForEach(voice.notes.write(latest.id), showWords);
```

- `write` gives the words that are kept, finds those still missing, and ends.
- `remove` takes the sound, the Marks and the words.
- `keepOnly(['ada'])` removes every Note of anyone else, and ends one that is
  being recorded here. Call it when someone signs out.
