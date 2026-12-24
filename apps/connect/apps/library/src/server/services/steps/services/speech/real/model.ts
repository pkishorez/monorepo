import { mkdir, rename, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import type * as Sherpa from 'sherpa-onnx-node';
import { download, exists, failed, readHash, readSize } from './fetch.ts';
import { heardWords } from './words.ts';

const PARAKEET =
  'https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/resolve/1ab9323565ddb038682214b292f588070a538ce2/';

interface Part {
  readonly name: string;
  readonly size: number;
  readonly sha256: string;
}

const MODEL: ReadonlyArray<Part> = [
  {
    name: 'encoder.int8.onnx',
    size: 652_184_296,
    sha256: 'a32b12d17bbbc309d0686fbbcc2987b5e9b8333a7da83fa6b089f0a2acd651ab',
  },
  {
    name: 'decoder.int8.onnx',
    size: 7_257_753,
    sha256: 'b6bb64963457237b900e496ee9994b59294526439fbcc1fecf705b31a15c6b4e',
  },
  {
    name: 'joiner.int8.onnx',
    size: 1_739_080,
    sha256: '7946164367946e7f9f29a122407c3252b680dbae9a51343eb2488d057c3c43d2',
  },
  {
    name: 'tokens.txt',
    size: 9384,
    sha256: 'ec182b70dd42113aff6c5372c75cac58c952443eb22322f57bbd7f53977d497d',
  },
];

export const MODEL_BYTES = MODEL.reduce((sum, part) => sum + part.size, 0);

const MODEL_FOLDER = 'parakeet';

const modelIn = (folder: string) => join(folder, MODEL_FOLDER);

export const modelInstalled = (folder: string) =>
  Effect.gen(function* () {
    for (const part of MODEL)
      if (!(yield* exists(join(modelIn(folder), part.name)))) return false;
    return true;
  });

export const installModel = (
  folder: string,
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
        if ((yield* readSize(file)) > part.size)
          yield* Effect.promise(() => rm(file, { force: true }));
        yield* download(`${PARAKEET}${part.name}`, file, (done) =>
          progress(before + Math.min(done, part.size)),
        );
        if ((yield* readHash(file, 'sha256', 'hex')) !== part.sha256) {
          yield* Effect.promise(() => rm(file, { force: true }));
          return yield* failed(
            `${part.name} did not match its checksum, so it was thrown away. Retry it.`,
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

const MODEL_RATE = 16_000;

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
          featConfig: { sampleRate: MODEL_RATE, featureDim: 80 },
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
      hear: (samples: Float32Array, rate: number) =>
        samples.length === 0
          ? Effect.succeed([])
          : Effect.tryPromise({
              try: () => {
                const stream = recognizer.createStream();
                stream.acceptWaveform({ samples, sampleRate: rate });
                return recognizer.decodeAsync(stream);
              },
              catch: () => failed('The speech could not be heard.'),
            }).pipe(Effect.map(heardWords)),
    };
  });
