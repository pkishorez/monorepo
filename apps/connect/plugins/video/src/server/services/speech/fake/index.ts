import { type Duration, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { EdgeFailed } from '../../programs/contract/index.ts';
import { type HeardWord, type Progress, Speech } from '../contract/index.ts';

const SCRIPT = [
  'Hello and welcome back to the channel, everyone.',
  'Today we look at how rivers shape a valley.',
  'This video is sponsored by Acme VPN, use code RIVER.',
  'Water carries stone and sand down the slope.',
  'Over thousands of years the stone cuts deep.',
  'So the valley takes the shape of a V.',
  'Glaciers instead carve a wide valley shaped like a U.',
  'Thanks for watching, and remember to like and subscribe.',
] as const;

const BLOCK = Speech.SAMPLE_RATE / 100;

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
      spans.push({
        start: open / Speech.SAMPLE_RATE,
        end: at / Speech.SAMPLE_RATE,
      });
      open = null;
    }
  }
  if (open !== null)
    spans.push({
      start: open / Speech.SAMPLE_RATE,
      end: samples.length / Speech.SAMPLE_RATE,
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

const FakeSpeech = Schema.Struct({
  runtime: Schema.Boolean,
  model: Schema.Boolean,
  offline: Schema.Boolean,
});

const OFFLINE = new EdgeFailed({
  message: 'Could not reach the speech downloads: this computer is offline',
});

export const fakeSpeech = (beat: Duration.Input) =>
  Fake.make({
    name: 'video.speech',
    state: FakeSpeech,
    initial: { runtime: false, model: false, offline: false },
    controls: {
      SetOffline: Fake.control(
        FakeSpeech,
        Schema.Struct({ offline: Schema.Boolean }),
        ({ offline }, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, offline })),
      ),
      SetInstalled: Fake.control(
        FakeSpeech,
        Schema.Struct({ installed: Schema.Boolean }),
        ({ installed }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            runtime: installed,
            model: installed,
          })),
      ),
    },
    layer: (state) =>
      Layer.sync(Speech, () => {
        let said = 0;
        const install = (part: 'runtime' | 'model', progress: Progress) =>
          Effect.gen(function* () {
            if ((yield* SubscriptionRef.get(state)).offline)
              return yield* OFFLINE;
            yield* installing(beat, SIZES[part], progress);
            yield* SubscriptionRef.update(state, (now) => ({
              ...now,
              [part]: true,
            }));
          });
        return Speech.of({
          runtimeInstalled: Effect.map(
            SubscriptionRef.get(state),
            ({ runtime }) => runtime,
          ),
          installRuntime: (progress) => install('runtime', progress),
          modelInstalled: Effect.map(
            SubscriptionRef.get(state),
            ({ model }) => model,
          ),
          installModel: (progress) => install('model', progress),
          load: Effect.succeed({
            hear: (samples) =>
              Effect.sync(() => {
                const words = spokenIn(samples).flatMap(({ start, end }) =>
                  wordsOver(SCRIPT[said++ % SCRIPT.length]!, start, end),
                );
                return {
                  text: words.map(({ text }) => text).join(' '),
                  words,
                };
              }),
          }),
        });
      }),
  });
