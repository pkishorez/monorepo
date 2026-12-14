import { Effect, Layer } from 'effect';
import {
  Ears,
  type HearingRate,
  SpeechFailed,
  type Word,
} from '../contract/index.ts';

const RATE: HearingRate = 16_000;

export const fakeEars = (
  state: EarsKnobs,
  talk: () => ReadonlyArray<Word>,
): Layer.Layer<Ears> =>
  Layer.succeed(Ears, {
    ready: Effect.sync(() => state.modelReady),
    install: (progress) =>
      Effect.gen(function* () {
        yield* progress(0.4);
        if (state.speech !== null)
          return yield* new SpeechFailed({ why: state.speech });
        yield* progress(1);
        state.modelReady = true;
      }),
    listen: Effect.sync(() => {
      let offset = 0;
      return {
        hear: (samples: Float32Array) =>
          Effect.sync(() => {
            const from = offset;
            const to = offset + samples.length / RATE;
            offset = to;
            if (state.silent) return [];
            return talk()
              .filter((word) => word.start >= from && word.start < to)
              .map((word) => ({
                text: word.text,
                start: word.start - from,
                end: word.end - from,
              }));
          }),
      };
    }),
  });

export interface EarsKnobs {
  modelReady: boolean;
  readonly speech: string | null;
  readonly silent: boolean;
}
