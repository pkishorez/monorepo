import { mkdir, rename, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import type * as Sherpa from 'sherpa-onnx-node';
import { download, exists, failed, hashOf, sizeOf } from './fetch.ts';
import { heardWords } from './words.ts';

export const PARAKEET =
  'https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/resolve/1ab9323565ddb038682214b292f588070a538ce2/';

interface Part {
  readonly name: string;
  readonly size: number;
  readonly hash: 'sha256' | 'git';
  readonly sum: string;
}

export const MODEL: ReadonlyArray<Part> = [
  {
    name: 'encoder.int8.onnx',
    size: 652_184_296,
    hash: 'sha256',
    sum: 'a32b12d17bbbc309d0686fbbcc2987b5e9b8333a7da83fa6b089f0a2acd651ab',
  },
  {
    name: 'decoder.int8.onnx',
    size: 7_257_753,
    hash: 'sha256',
    sum: 'b6bb64963457237b900e496ee9994b59294526439fbcc1fecf705b31a15c6b4e',
  },
  {
    name: 'joiner.int8.onnx',
    size: 1_739_080,
    hash: 'sha256',
    sum: '7946164367946e7f9f29a122407c3252b680dbae9a51343eb2488d057c3c43d2',
  },
  {
    name: 'tokens.txt',
    size: 9384,
    hash: 'git',
    sum: 'f0742785f6073e80b911964c455b05f3609bf23b',
  },
];

export const MODEL_BYTES = MODEL.reduce((sum, part) => sum + part.size, 0);

const MODEL_FOLDER = 'parakeet';

const modelIn = (folder: string) => join(folder, MODEL_FOLDER);

const checked = (file: string, part: Part) =>
  Effect.map(
    part.hash === 'sha256'
      ? hashOf(file, 'sha256')
      : hashOf(file, 'sha1', `blob ${part.size}\0`),
    (found) => found?.hex === part.sum,
  );

export const modelInstalled = (folder: string) =>
  Effect.gen(function* () {
    for (const part of MODEL)
      if (!(yield* exists(join(modelIn(folder), part.name)))) return false;
    return true;
  });

export const installModel = (
  folder: string,
  base: string,
  progress: (done: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    yield* Effect.tryPromise({
      try: () => mkdir(modelIn(folder), { recursive: true }),
      catch: () => failed(`Could not make ${modelIn(folder)}.`),
    });
    let before = 0;
    for (const part of MODEL) {
      const whole = join(modelIn(folder), part.name);
      if (!(yield* exists(whole))) {
        const file = `${whole}.part`;
        if ((yield* sizeOf(file)) > part.size)
          yield* Effect.promise(() => rm(file, { force: true }));
        yield* download(`${base}${part.name}`, file, (done) =>
          progress(before + Math.min(done, part.size)),
        );
        if (!(yield* checked(file, part))) {
          yield* Effect.promise(() => rm(file, { force: true }));
          return yield* failed(
            `${part.name} did not match its checksum, so it was thrown away. Try again.`,
          );
        }
        yield* Effect.tryPromise({
          try: () => rename(file, whole),
          catch: () => failed(`Could not keep ${part.name}.`),
        });
      }
      before += part.size;
      yield* progress(before);
    }
  });

export const RATE = 16_000;

const threads = () => Math.max(1, Math.min(4, availableParallelism() - 1));

export const loadModel = (folder: string, load: () => typeof Sherpa) =>
  Effect.gen(function* () {
    const sherpa = yield* Effect.try({
      try: load,
      catch: () => failed('The speech runtime does not run on this Computer.'),
    });
    const at = modelIn(folder);
    const recognizer = yield* Effect.tryPromise({
      try: () =>
        sherpa.OfflineRecognizer.createAsync({
          featConfig: { sampleRate: RATE, featureDim: 80 },
          modelConfig: {
            transducer: {
              encoder: join(at, 'encoder.int8.onnx'),
              decoder: join(at, 'decoder.int8.onnx'),
              joiner: join(at, 'joiner.int8.onnx'),
            },
            tokens: join(at, 'tokens.txt'),
            modelType: 'nemo_transducer',
            numThreads: threads(),
            provider: 'cpu',
            debug: 0,
          },
        }),
      catch: () => failed('The speech model could not be loaded.'),
    });
    return {
      hear: (samples: Float32Array) =>
        samples.length === 0
          ? Effect.succeed([])
          : Effect.tryPromise({
              try: () => {
                const stream = recognizer.createStream();
                stream.acceptWaveform({ samples, sampleRate: RATE });
                return recognizer.decodeAsync(stream);
              },
              catch: () => failed('The speech could not be heard.'),
            }).pipe(Effect.map(heardWords)),
    };
  });
