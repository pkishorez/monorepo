import { Context, Effect, Layer, Schema, Semaphore, Stream } from 'effect';
import {
  AudioRecorder,
  active,
  rate,
  transaction,
  type Recording,
} from '../audio-recorder/index.ts';
import { Word, words, timeline, type Chunk } from './timeline.ts';
export { timeline, Word };
export const Transcript = Schema.Struct({
  frames: Schema.Number,
  words: Schema.Array(Word),
});
const read = (id: string) =>
  Effect.tryPromise(
    async (): Promise<Transcript> =>
      ((await transaction('transcripts', (s) => s.get(id))) as
        | Transcript
        | undefined) ?? { frames: 0, words: [] },
  );
const make = Effect.gen(function* () {
  const audio = yield* AudioRecorder;
  const lock = yield* Semaphore.make(1);
  let engine: Worker | undefined;
  let progress = 0;
  const recognize = (data: Int16Array) =>
    Effect.tryPromise(
      (signal) =>
        new Promise<Chunk[]>((resolve, reject) => {
          engine ??= new Worker(new URL('./worker.ts', import.meta.url), {
            type: 'module',
          });
          const worker = engine;
          const fail = (reason: unknown) => {
            worker.terminate();
            engine = undefined;
            progress = 0;
            reject(reason);
          };
          signal.onabort = () => fail(signal.reason);
          worker.onerror = (e) => fail(new Error(e.message));
          worker.onmessage = ({
            data: message,
          }: MessageEvent<{
            error?: string;
            chunks?: Chunk[];
            progress?: number;
          }>) => {
            if (message.error) fail(new Error(message.error));
            else if (message.chunks) resolve(message.chunks);
            else progress = message.progress ?? 0;
          };
          worker.postMessage(data, [data.buffer]);
        }),
    );
  const advance = (r: Recording) =>
    Effect.gen(function* () {
      const saved = yield* read(r.id);
      const start = saved.frames;
      const length = Math.min(r.frames - start, rate * 12);
      if (length <= 0 || (active(r) && length < rate * 5)) return saved;
      const pcm = yield* audio.samples(r.id, start, length);
      let count = length;
      if (active(r) || start + length < r.frames) {
        let lowest = Infinity;
        for (let end = length; end > length - rate; end -= 320) {
          let energy = 0;
          for (let i = end - 320; i < end; i++) energy += Math.abs(pcm[i]!);
          if (energy < lowest) {
            lowest = energy;
            count = end;
          }
        }
      }
      const clip = pcm.slice(0, count);
      const chunks = clip.some((n) => Math.abs(n) > 64)
        ? yield* recognize(clip)
        : [];
      const next = {
        frames: start + count,
        words: [...saved.words, ...words(chunks, start / 16, count / 16)],
      };
      yield* Effect.tryPromise(() =>
        transaction('transcripts', (s) => s.put(next, r.id), 'readwrite'),
      );
      return next;
    }).pipe(lock.withPermits(1));
  const snapshot = (recording: Recording, transcript: Transcript) => ({
    ...transcript,
    items: timeline(transcript.words, recording.markers),
    complete: !active(recording) && transcript.frames >= recording.frames,
  });
  return {
    read: (recording: Recording) =>
      read(recording.id).pipe(Effect.map((t) => snapshot(recording, t))),
    advance,
    progress: () => progress,
    transcribe: (recording: Recording) =>
      Stream.fromEffectRepeat(advance(recording)).pipe(
        Stream.map((t) => snapshot(recording, t)),
        Stream.takeUntil(
          (t) =>
            t.complete ||
            (recording.frames - t.frames < rate * 5 && active(recording)),
        ),
      ),
    close: () => {
      engine?.terminate();
      engine = undefined;
      progress = 0;
    },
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
export type Transcript = typeof Transcript.Type;
