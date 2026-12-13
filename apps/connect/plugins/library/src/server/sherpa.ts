import { Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import { Ears, SOUND_RATE, SpeechFailed } from './library/index.ts';
import { type From, install, installed, load, RATE } from './speech/index.ts';

const failed = (why: string) => new SpeechFailed({ why });

export const sherpa = (from: From = {}) =>
  Layer.effect(
    Ears,
    Effect.gen(function* () {
      if (RATE !== SOUND_RATE) yield* Effect.die('speech rates differ');
      const files = yield* Plugin.files;
      const folder =
        files.onDisk === undefined
          ? Effect.fail(failed('This Computer keeps no Files on disk.'))
          : Effect.mapError(files.onDisk('speech'), ({ why }) => failed(why));
      const mapped = Effect.mapError(({ why }: { readonly why: string }) =>
        failed(why),
      );
      return {
        ready: Effect.flatMap(folder, installed).pipe(
          Effect.orElseSucceed(() => false),
        ),
        install: (progress) =>
          Effect.flatMap(folder, (at) => mapped(install(at, progress, from))),
        listen: Effect.flatMap(folder, (at) =>
          Effect.map(mapped(load(at)), (model) => ({
            hear: (samples: Float32Array) => mapped(model.hear(samples)),
          })),
        ),
      };
    }),
  );
