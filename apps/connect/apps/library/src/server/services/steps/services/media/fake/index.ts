import { Effect } from 'effect';
import { gated } from '../../../shared/index.ts';
import { Media, MediaFailed } from '../contract/index.ts';
import type { Levels } from '../contract/index.ts';

const failed = (why: string) => new MediaFailed({ why });

const SECONDS = 40;
const FRAMES_A_SECOND = 100;
const SPOKEN = 70;

const LEVELS: Levels = {
  rate: 16_000,
  step: 1 / FRAMES_A_SECOND,
  start: 0,
  db: Float32Array.from({ length: SECONDS * FRAMES_A_SECOND }, (_, frame) =>
    frame % FRAMES_A_SECOND < SPOKEN ? -20 : -80,
  ),
};

export const media = ({ hasSound = true } = {}) =>
  gated({
    name: 'media',
    service: Media,
    make: (pass, write) => ({
      probe: () =>
        Effect.as(pass('probe', failed), {
          duration: SECONDS,
          fps: 25,
          videoStart: 0,
          audioStart: 0,
          bitrate: null,
          soundBitrate: null,
          sampleRate: 48_000,
          channels: 2,
          hasSound,
          videoDuration: SECONDS,
          audioDuration: SECONDS,
        }),
      sound: ({ out }, progress) =>
        Effect.gen(function* () {
          yield* pass('sound', failed);
          if (out !== null) yield* write(out, 'the sound');
          yield* progress(1);
          return LEVELS;
        }),
      cut: ({ plan, folder }, progress) =>
        Effect.gen(function* () {
          yield* progress(0.5);
          yield* pass('cut', failed);
          const file = `${folder}/short.mp4`;
          yield* write(file, `the short video, ${plan.length} s`);
          yield* progress(1);
          return { file, seconds: plan.length };
        }),
    }),
  });
