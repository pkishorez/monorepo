import { type Duration, Effect, Layer } from 'effect';
import type { Range } from '../../plugin.ts';
import { Disk } from '../disk/contract.ts';
import {
  FAKE_SECONDS,
  paceOf,
  PAUSE_SECONDS,
  SENTENCE_SECONDS,
} from '../script.ts';
import { AUDIO_RATE, Media, type Probe } from './contract.ts';

const ORIGINAL: Probe = {
  duration: FAKE_SECONDS,
  fps: 30,
  videoStart: 0,
  audioStart: 0,
  bitrate: null,
  sampleRate: 48_000,
  channels: 2,
};

const CYCLE = SENTENCE_SECONDS + PAUSE_SECONDS;

export const fakeSilences = (): ReadonlyArray<Range> => {
  const found: Array<Range> = [];
  for (let start = SENTENCE_SECONDS; start < FAKE_SECONDS; start += CYCLE)
    found.push({ start, end: Math.min(FAKE_SECONDS, start + PAUSE_SECONDS) });
  return found;
};

export const fakeSound = (): Uint8Array => {
  const samples = new Int16Array(FAKE_SECONDS * AUDIO_RATE);
  let seed = 7;
  for (let at = 0; at < samples.length; at++) {
    const time = at / AUDIO_RATE;
    if (time % CYCLE >= SENTENCE_SECONDS) continue;
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    samples[at] = (seed % 6_000) - 3_000;
  }
  return new Uint8Array(samples.buffer);
};

const lengthOf = (ranges: ReadonlyArray<Range>) =>
  ranges.reduce((sum, { start, end }) => sum + end - start, 0);

export const fakeMedia = (beat: Duration.Input) =>
  Layer.effect(
    Media,
    Effect.gen(function* () {
      const disk = yield* Disk;
      const lengths = new Map<string, number>();
      const work = (
        key: string,
        progress: (fraction: number) => Effect.Effect<void>,
      ) =>
        Effect.gen(function* () {
          for (let at = 1; at <= 10; at++) {
            yield* Effect.sleep(paceOf(beat, key));
            yield* progress(at / 10);
          }
        });
      return Media.of({
        probe: (file) =>
          Effect.succeed(
            lengths.has(file)
              ? { ...ORIGINAL, duration: lengths.get(file)! }
              : ORIGINAL,
          ),
        audio: ({ out, progress }) =>
          Effect.gen(function* () {
            yield* work(out, progress);
            yield* disk.write(out, fakeSound());
            return fakeSilences();
          }),
        render: ({ kept, out, progress }) =>
          Effect.gen(function* () {
            yield* work(out, progress);
            yield* disk.write(out, new Uint8Array(2_000_000));
            lengths.set(out, lengthOf(kept));
          }),
        clip: ({ ranges, out }) =>
          Effect.gen(function* () {
            yield* Effect.sleep(paceOf(beat, out));
            yield* disk.write(out, new Uint8Array(300_000));
            lengths.set(out, lengthOf(ranges));
          }),
      });
    }),
  );
