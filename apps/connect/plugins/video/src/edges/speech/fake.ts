import { type Duration, Effect, Layer, Ref } from 'effect';
import { SCRIPT } from '../script.ts';
import {
  type HeardWord,
  type Progress,
  SAMPLE_RATE,
  Speech,
} from './contract.ts';

const BLOCK = SAMPLE_RATE / 100;

const spokenIn = (samples: Float32Array) => {
  const spans: Array<{ start: number; end: number }> = [];
  let open: number | null = null;
  for (let at = 0; at < samples.length; at += BLOCK) {
    let energy = 0;
    const end = Math.min(samples.length, at + BLOCK);
    for (let i = at; i < end; i++) energy += Math.abs(samples[i]!);
    const loud = energy / (end - at) > 0.01;
    if (loud && open === null) open = at;
    if (!loud && open !== null) {
      spans.push({ start: open / SAMPLE_RATE, end: at / SAMPLE_RATE });
      open = null;
    }
  }
  if (open !== null)
    spans.push({
      start: open / SAMPLE_RATE,
      end: samples.length / SAMPLE_RATE,
    });
  return spans.filter(({ start, end }) => end - start > 0.3);
};

const wordsOver = (
  sentence: string,
  start: number,
  end: number,
): ReadonlyArray<HeardWord> => {
  const words = sentence.split(' ');
  const each = (end - start) / words.length;
  return words.map((text, at) => ({
    text,
    start: start + at * each,
    end: start + (at + 0.8) * each,
  }));
};

const SIZES = { runtime: 35_000_000, model: 640_000_000 };

const installing = (beat: Duration.Input, total: number, progress: Progress) =>
  Effect.gen(function* () {
    for (let at = 0; at <= 20; at++) {
      yield* Effect.sleep(beat);
      yield* progress({ done: Math.round((total * at) / 20), total });
    }
  });

export const fakeSpeech = (beat: Duration.Input, installed: boolean) =>
  Layer.effect(
    Speech,
    Effect.gen(function* () {
      const runtime = yield* Ref.make(installed);
      const model = yield* Ref.make(installed);
      let said = 0;
      return Speech.of({
        runtimeInstalled: Ref.get(runtime),
        installRuntime: (progress) =>
          Effect.andThen(
            installing(beat, SIZES.runtime, progress),
            Ref.set(runtime, true),
          ),
        modelInstalled: Ref.get(model),
        installModel: (progress) =>
          Effect.andThen(
            installing(beat, SIZES.model, progress),
            Ref.set(model, true),
          ),
        load: Effect.succeed({
          hear: (samples) =>
            Effect.sync(() => {
              const words = spokenIn(samples).flatMap(({ start, end }) =>
                wordsOver(SCRIPT[said++ % SCRIPT.length]!, start, end),
              );
              return { text: words.map(({ text }) => text).join(' '), words };
            }),
        }),
      });
    }),
  );
