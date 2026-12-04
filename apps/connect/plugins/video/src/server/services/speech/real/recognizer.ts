import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Effect, Semaphore } from 'effect';
import { EdgeFailed } from '../../programs/contract/index.ts';
import { type Recognizer, Speech } from '../contract/index.ts';
import { heardWords } from './words.ts';

const THREADS = Math.min(4, availableParallelism());

export const MODEL_FILES = [
  'encoder.int8.onnx',
  'decoder.int8.onnx',
  'joiner.int8.onnx',
  'tokens.txt',
] as const;

const failed = (message: string) => (cause: unknown) =>
  new EdgeFailed({ message: `${message}: ${EdgeFailed.whyOf(cause)}` });

export const loadRecognizer = (
  folder: string,
  load: () => typeof import('sherpa-onnx-node'),
) =>
  Effect.gen(function* () {
    const sherpa = yield* Effect.try({
      try: load,
      catch: failed('sherpa-onnx does not run on this computer'),
    });
    const recognizer = yield* Effect.tryPromise({
      try: () =>
        sherpa.OfflineRecognizer.createAsync({
          featConfig: { sampleRate: Speech.SAMPLE_RATE, featureDim: 80 },
          modelConfig: {
            transducer: {
              encoder: join(folder, 'encoder.int8.onnx'),
              decoder: join(folder, 'decoder.int8.onnx'),
              joiner: join(folder, 'joiner.int8.onnx'),
            },
            tokens: join(folder, 'tokens.txt'),
            modelType: 'nemo_transducer',
            numThreads: THREADS,
            provider: 'cpu',
            debug: 0,
          },
        }),
      catch: failed(`The speech model in ${folder} could not be loaded`),
    });
    const lock = yield* Semaphore.make(1);
    const hear: Recognizer['hear'] = (samples) =>
      samples.length === 0
        ? Effect.succeed({ text: '', words: [] })
        : Effect.tryPromise({
            try: () => {
              const stream = recognizer.createStream();
              stream.acceptWaveform({
                samples,
                sampleRate: Speech.SAMPLE_RATE,
              });
              return recognizer.decodeAsync(stream);
            },
            catch: failed('The audio could not be transcribed'),
          }).pipe(
            lock.withPermits(1),
            Effect.map((result) => ({
              text: result.text.trim(),
              words: heardWords(result),
            })),
          );
    return { hear } satisfies Recognizer;
  });
