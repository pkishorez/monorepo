import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diskAt } from '../../disk/real/index.ts';
import { Media } from '../contract/index.ts';
import { ProgramsReal } from '../../programs/real/index.ts';
import { realMedia } from '../real/index.ts';

const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

let data = '';

beforeAll(() => {
  if (!hasFfmpeg) return;
  data = mkdtempSync(join(tmpdir(), 'video-media-'));
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x240:rate=30',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:sample_rate=48000',
      '-af',
      "volume=enable='between(t,2,3)':volume=0",
      '-t',
      '6',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      join(data, 'original.mp4'),
    ],
    { stdio: 'ignore' },
  );
});

afterAll(() => {
  if (data !== '') rmSync(data, { recursive: true, force: true });
});

const withMedia = <A, E>(
  test: (media: Media['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Media, test).pipe(
      Effect.provide(
        realMedia.pipe(Layer.provide([diskAt(data), ProgramsReal])),
      ),
    ),
  );

describe.skipIf(!hasFfmpeg)('Media on the real ffmpeg', () => {
  it('reads a video, takes its sound out and finds its pause', () =>
    withMedia((media) =>
      Effect.gen(function* () {
        const original = yield* media.probe('original.mp4');
        expect(original.duration).toBeCloseTo(6, 0);
        expect(original.fps).toBe(30);
        const seen: Array<number> = [];
        const silences = yield* media.audio({
          original: 'original.mp4',
          out: 'work/audio.pcm',
          progress: (fraction) => Effect.sync(() => void seen.push(fraction)),
        });
        expect(statSync(join(data, 'work/audio.pcm')).size).toBeCloseTo(
          6 * 16_000 * 2,
          -4,
        );
        expect(silences).toContainEqual({
          start: expect.closeTo(2, 0),
          end: expect.closeTo(3, 0),
        });
        expect(seen.length).toBeGreaterThan(0);
      }),
    ));

  it(
    'renders the kept ranges, and makes a clip',
    () =>
      withMedia((media) =>
        Effect.gen(function* () {
          yield* media.render({
            original: 'original.mp4',
            kept: [
              { start: 0, end: 2 },
              { start: 3, end: 6 },
            ],
            fps: 30,
            origin: 0,
            folder: 'work/render',
            out: 'work/video.mp4',
            progress: () => Effect.void,
            say: () => Effect.void,
          });
          const short = yield* media.probe('work/video.mp4');
          expect(short.duration).toBeCloseTo(5, 0);
          yield* media.clip({
            original: 'original.mp4',
            ranges: [{ start: 1, end: 4 }],
            out: 'assets/clips/0.mp4',
          });
          const clip = yield* media.probe('assets/clips/0.mp4');
          expect(clip.duration).toBeCloseTo(3, 0);
        }),
      ),
    60_000,
  );
});
