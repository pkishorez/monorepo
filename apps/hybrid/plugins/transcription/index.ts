import { Context, Effect, Layer, Option, Semaphore, Stream } from 'effect';
import {
  AudioRecorder,
  active,
  rate,
  transaction,
  type Recording,
} from '../audio-recorder/index.ts';
import { appleEngine } from './apple.ts';
import type { Engine } from './engine.ts';
import { tinyEngine } from './tiny-asr/index.ts';
import { EMPTY, timeline, type Transcript, type Word } from './timeline.ts';
export { EMPTY, overlaps, timeline, Transcript, Word } from './timeline.ts';

const LONGEST = rate * 25;
const read = (id: string) =>
  Effect.tryPromise(
    async () =>
      ((await transaction('transcripts', (s) => s.get(id))) as
        | Transcript
        | undefined) ?? EMPTY,
  );
const save = (id: string, transcript: Transcript) =>
  Effect.tryPromise(() =>
    transaction(
      'transcripts',
      (s) => s.put({ ...transcript, draft: [], heard: transcript.frames }, id),
      'readwrite',
    ),
  );
const later =
  (ms: number) =>
  (word: Word): Word => ({
    text: word.text,
    atMs: word.atMs + ms,
    endMs: word.endMs + ms,
  });

interface Listening {
  id: string;
  start: number;
  transcript: Transcript;
}

const make = Effect.gen(function* () {
  const audio = yield* AudioRecorder;
  const lock = yield* Semaphore.make(1);
  const tiny = tinyEngine(({ id, from, to }) =>
    from < to
      ? Effect.runPromise(audio.samples(id, from, to - from))
      : Promise.resolve(new Int16Array()),
  );
  const first = Option.getOrElse(appleEngine(), () => tiny);
  let engine = first;
  let listening: Listening | undefined;
  const use = (next: Engine) => {
    listening = undefined;
    engine.close();
    engine = next;
  };
  const listen = (r: Recording) =>
    Effect.gen(function* () {
      if (listening?.id === r.id && listening.transcript.heard <= r.frames)
        return listening;
      const { frames, words } = yield* read(r.id);
      return {
        id: r.id,
        start: frames,
        transcript: { frames, words, draft: [], heard: frames },
      };
    });
  const hear = (r: Recording): Effect.Effect<Transcript, unknown> =>
    Effect.gen(function* () {
      const { start, transcript: before } = yield* listen(r);
      const from = before.heard;
      const to = Math.min(r.frames, from + LONGEST);
      const last = r.state !== 'recording' && to === r.frames;
      if (before.frames >= r.frames || (from === to && !last)) return before;
      const said = yield* Effect.tryPromise(() =>
        engine.hear({
          id: r.id,
          from,
          to,
          first: from === start,
          last,
        }),
      );
      const settled = said.words.map(later(start / 16));
      const end = settled.at(-1)?.endMs;
      const transcript = {
        frames: last
          ? to
          : end === undefined
            ? before.frames
            : Math.min(to, Math.round(end * 16)),
        words: [...before.words, ...settled],
        draft: said.draft.map(later(start / 16)),
        heard: to,
      };
      if (transcript.frames > before.frames) yield* save(r.id, transcript);
      listening = last ? undefined : { id: r.id, start, transcript };
      return transcript;
    });
  const advance = (r: Recording) =>
    hear(r).pipe(
      Effect.catch((error) => {
        const next = engine === tiny ? undefined : tiny;
        use(next ?? first);
        return next ? hear(r) : Effect.fail(error);
      }),
      Effect.onInterrupt(() => Effect.sync(() => use(first))),
      lock.withPermits(1),
    );
  const snapshot = (recording: Recording, transcript: Transcript) => ({
    ...transcript,
    items: timeline(
      [...transcript.words, ...transcript.draft],
      recording.markers,
    ),
    complete: !active(recording) && transcript.frames >= recording.frames,
  });
  return {
    read: (recording: Recording) =>
      read(recording.id).pipe(Effect.map((t) => snapshot(recording, t))),
    advance,
    engine: () => engine.name,
    progress: () => engine.progress(),
    transcribe: (recording: Recording) =>
      Stream.fromEffectRepeat(advance(recording)).pipe(
        Stream.map((t) => snapshot(recording, t)),
        Stream.takeUntil(
          (t) =>
            t.complete || (active(recording) && t.heard >= recording.frames),
        ),
      ),
    warm: Effect.sync(() => engine.warm()),
    close: () => use(first),
  };
});
export class Transcription extends Context.Service<
  Transcription,
  Effect.Success<typeof make>
>()('Hybrid/Transcription') {
  static readonly layer = Layer.effect(Transcription, make).pipe(
    Layer.provide(AudioRecorder.layer),
  );
}
