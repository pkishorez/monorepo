import { open } from 'node:fs/promises';
import { Effect, Layer } from 'effect';
import { Files } from '../../../../files/contract/index.ts';
import { Speech } from '../contract/index.ts';
import type { Word } from '../contract/index.ts';
import { failed } from './fetch.ts';
import {
  installModel,
  loadModel,
  MODEL_BYTES,
  modelInstalled,
} from './model.ts';
import { speechPieces } from './pieces.ts';
import {
  installRuntime,
  requireSherpa,
  RUNTIME_BYTES,
  runtimeInstalled,
} from './runtime.ts';

const BYTES = 2;
const ALL_BYTES = RUNTIME_BYTES + MODEL_BYTES;

const installed = (folder: string) =>
  Effect.map(
    Effect.all([runtimeInstalled(folder), modelInstalled(folder)]),
    (found) => found.every(Boolean),
  );

const install = (
  folder: string,
  progress: (fraction: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    yield* progress(0);
    yield* installRuntime(folder, (done) =>
      progress(Math.min(RUNTIME_BYTES, done) / ALL_BYTES),
    );
    yield* installModel(folder, (done) =>
      progress((RUNTIME_BYTES + done) / ALL_BYTES),
    );
  });

const soundIn = (file: string, rate: number) =>
  Effect.map(
    Effect.acquireRelease(
      Effect.tryPromise({
        try: () => open(file, 'r'),
        catch: () => failed('The sound could not be read'),
      }),
      (handle) => Effect.promise(() => handle.close()),
    ),
    (handle) => (start: number, end: number) =>
      Effect.tryPromise({
        try: async () => {
          const first = Math.round(start * rate);
          const count = Math.max(0, Math.round(end * rate) - first);
          const bytes = Buffer.alloc(count * BYTES);
          const { bytesRead } = await handle.read(
            bytes,
            0,
            bytes.length,
            first * BYTES,
          );
          return Float32Array.from(
            { length: Math.floor(bytesRead / BYTES) },
            (_, at) => bytes.readInt16LE(at * BYTES) / 32768,
          );
        },
        catch: () => failed('The sound could not be read'),
      }),
  );

export const speechLayer = Layer.effect(Speech)(
  Effect.gen(function* () {
    const files = yield* Files;
    return {
      hear: ({ file, levels }, { getting, hearing }) =>
        Effect.scoped(
          Effect.gen(function* () {
            const folder = yield* Effect.mapError(
              files.speechFolder,
              ({ why }) => failed(why),
            );
            if (!(yield* installed(folder))) yield* install(folder, getting);
            yield* hearing(0);
            const model = yield* loadModel(folder, () => requireSherpa(folder));
            const samples = yield* soundIn(file, levels.rate);
            const pieces = speechPieces(levels);
            const words: Array<Word> = [];
            for (const [at, { start, end }] of pieces.entries()) {
              const heard = yield* model.hear(
                yield* samples(start, end),
                levels.rate,
              );
              const placed = (time: number) =>
                levels.start + Math.min(end, Math.max(start, start + time));
              words.push(
                ...heard
                  .filter(({ text }) => text.trim() !== '')
                  .map((word) => ({
                    text: word.text.trim(),
                    start: placed(word.start),
                    end: placed(word.end),
                  })),
              );
              yield* hearing((at + 1) / pieces.length);
            }
            return words;
          }),
        ),
    };
  }),
);
