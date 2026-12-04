import { type Duration, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import type { Range } from '../../../../contract/index.ts';
import { Disk } from '../../disk/contract/index.ts';
import { Media, type Probe } from '../contract/index.ts';

const SENTENCE_SECONDS = 3.5;

const PAUSE_SECONDS = 0.5;

const originalOf = (seconds: number): Probe => ({
  duration: seconds,
  fps: 30,
  videoStart: 0,
  audioStart: 0,
  bitrate: null,
  sampleRate: 48_000,
  channels: 2,
});

const CYCLE = SENTENCE_SECONDS + PAUSE_SECONDS;

export const fakeSilences = (seconds: number): ReadonlyArray<Range> => {
  const found: Array<Range> = [];
  for (let start = SENTENCE_SECONDS; start < seconds; start += CYCLE)
    found.push({ start, end: Math.min(seconds, start + PAUSE_SECONDS) });
  return found;
};

export const fakeSound = (seconds: number): Uint8Array => {
  const samples = new Int16Array(seconds * Media.AUDIO_RATE);
  let seed = 7;
  for (let at = 0; at < samples.length; at++) {
    const time = at / Media.AUDIO_RATE;
    if (time % CYCLE >= SENTENCE_SECONDS) continue;
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    samples[at] = (seed % 6_000) - 3_000;
  }
  return new Uint8Array(samples.buffer);
};

const lengthOf = (ranges: ReadonlyArray<Range>) =>
  ranges.reduce((sum, { start, end }) => sum + end - start, 0);

const FakeMedia = Schema.Struct({
  ffmpeg: Schema.Boolean,
  ffprobe: Schema.Boolean,
});

export const fakeMedia = (beat: Duration.Input, seconds: number) =>
  Fake.make({
    name: 'video.media',
    state: FakeMedia,
    initial: { ffmpeg: true, ffprobe: true },
    controls: {
      SetInstalled: Fake.control(
        FakeMedia,
        Schema.Struct({
          program: Schema.Literals(['ffmpeg', 'ffprobe']),
          installed: Schema.Boolean,
        }),
        ({ program, installed }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            [program]: installed,
          })),
      ),
    },
    layer: (state) =>
      Layer.effect(
        Media,
        Effect.gen(function* () {
          const disk = yield* Disk;
          const original = originalOf(seconds);
          const lengths = new Map<string, number>();
          const work = (progress: (fraction: number) => Effect.Effect<void>) =>
            Effect.gen(function* () {
              for (let at = 1; at <= 10; at++) {
                yield* Effect.sleep(beat);
                yield* progress(at / 10);
              }
            });
          return Media.of({
            ready: (program) =>
              Effect.flatMap(
                Effect.andThen(Effect.sleep(beat), SubscriptionRef.get(state)),
                (installed) =>
                  installed[program]
                    ? Effect.void
                    : Effect.fail(Media.missing(program)),
              ),
            probe: (file) =>
              Effect.succeed(
                lengths.has(file)
                  ? { ...original, duration: lengths.get(file)! }
                  : original,
              ),
            audio: ({ out, progress }) =>
              Effect.gen(function* () {
                yield* work(progress);
                yield* disk.write(out, fakeSound(seconds));
                return fakeSilences(seconds);
              }),
            render: ({ kept, out, progress }) =>
              Effect.gen(function* () {
                yield* work(progress);
                yield* disk.write(out, new Uint8Array(2_000_000));
                lengths.set(out, lengthOf(kept));
              }),
            clip: ({ ranges, out }) =>
              Effect.gen(function* () {
                yield* Effect.sleep(beat);
                yield* disk.write(out, new Uint8Array(300_000));
                lengths.set(out, lengthOf(ranges));
              }),
          });
        }),
      ),
  });
