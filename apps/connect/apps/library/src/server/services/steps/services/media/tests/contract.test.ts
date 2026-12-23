import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Fiber, Layer, Option } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ToolGone } from '../../../../programs/contract/index.ts';
import { programsLayer } from '../../../../programs/real/index.ts';
import { Media, MediaFailed } from '../contract/index.ts';
import type { CutPlan } from '../contract/index.ts';
import { media } from '../fake/index.ts';
import { mediaLayer } from '../real/index.ts';

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

const newFolder = () => mkdtempSync(join(tmpdir(), 'media-'));

const quiet = () => Effect.void;

const PLAN: CutPlan = {
  fps: 30_000 / 1001,
  origin: 0,
  length: 5,
  fade: 0.03,
  kept: [
    { start: 0, end: 2 },
    { start: 5, end: 8 },
  ],
};

const keepsTheContract = (layer: Layer.Layer<Media>, video: () => string) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Media | Scope.Scope>) =>
    Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

  it('hears how loud each moment is, and keeps the sound when asked', () =>
    run(
      Effect.gen(function* () {
        const { probe, sound } = yield* Media;
        const file = video();
        const seen = yield* probe(file);
        expect(seen.hasSound).toBe(true);
        const out = join(newFolder(), 'sound');
        const told: Array<number> = [];
        const levels = yield* sound({ file, probe: seen, out }, (fraction) =>
          Effect.sync(() => void told.push(fraction)),
        );
        expect(levels.db.length * levels.step).toBeCloseTo(seen.duration, 0);
        expect(existsSync(out)).toBe(true);
        expect(told.at(-1)).toBeCloseTo(1, 1);
      }),
    ));

  it('makes a video of the pieces kept, as long as they are together', () =>
    run(
      Effect.gen(function* () {
        const { probe, cut } = yield* Media;
        const file = video();
        const folder = newFolder();
        const short = yield* cut(
          { file, probe: yield* probe(file), plan: PLAN, folder },
          quiet,
        );
        expect(short.file.startsWith(folder)).toBe(true);
        expect(existsSync(short.file)).toBe(true);
        expect(short.seconds).toBeCloseTo(PLAN.length, 0);
      }),
    ));
};

describe.skipIf(!hasFfmpeg)('real', { timeout: 30_000 }, () => {
  const layer = Layer.provide(mediaLayer, programsLayer);
  let made: string | null = null;
  const video = () => {
    if (made !== null) return made;
    made = join(newFolder(), 'video.mp4');
    execFileSync(
      'ffmpeg',
      `-loglevel error -f lavfi -i testsrc=r=30000/1001:d=10 -f lavfi -i sine=r=44100:d=10 -shortest -pix_fmt yuv420p ${made}`.split(
        ' ',
      ),
    );
    return made;
  };
  keepsTheContract(layer, video);

  it('writes the sound as 16-bit samples at the rate it says', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { probe, sound } = yield* Media;
        const file = video();
        const out = join(newFolder(), 'sound');
        const { rate } = yield* sound(
          { file, probe: yield* probe(file), out },
          quiet,
        );
        expect(statSync(out).size / 2 / rate).toBeCloseTo(10, 1);
      }).pipe(Effect.provide(layer)),
    ));

  it('gives every picture of the short video the same time on screen', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { probe, cut } = yield* Media;
        const file = video();
        const short = yield* cut(
          {
            file,
            probe: yield* probe(file),
            plan: PLAN,
            folder: newFolder(),
          },
          quiet,
        );
        const times = execFileSync(
          'ffprobe',
          `-v error -select_streams v -show_entries frame=pts_time -of csv=p=0 ${short.file}`.split(
            ' ',
          ),
          { encoding: 'utf8' },
        )
          .trim()
          .split('\n')
          .map(Number.parseFloat);
        const gaps = times.slice(1).map((time, at) => time - times[at]!);
        expect(Math.max(...gaps)).toBeLessThan(1.5 / PLAN.fps);
        expect(Math.min(...gaps)).toBeGreaterThan(0.5 / PLAN.fps);
      }).pipe(Effect.provide(layer)),
    ));

  it('fails on what is no video', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { probe } = yield* Media;
        const file = join(newFolder(), 'video.mp4');
        writeFileSync(file, 'nothing');
        expect(yield* Effect.flip(probe(file))).toBeInstanceOf(MediaFailed);
      }).pipe(Effect.provide(layer)),
    ));
});

describe('fake', () => {
  const world = FakeWorld.make([media()]);
  const layer = Layer.provide(world.layer, NodeServices.layer);
  const press = (control: string, payload: unknown = {}) =>
    world.control('media', control, payload);

  keepsTheContract(layer, () => 'video.mp4');

  it('fails, loses its program, holds and lets go', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { probe } = yield* Media;
        const asked = probe('video.mp4');
        yield* press('Break', { why: 'It is no video' });
        expect(yield* Effect.flip(asked)).toBeInstanceOf(MediaFailed);
        yield* press('LoseTool', { tool: 'ffmpeg', state: 'Missing' });
        expect(yield* Effect.flip(asked)).toBeInstanceOf(ToolGone);
        yield* press('Mend');
        yield* press('Hold', { call: 'probe' });
        const held = yield* Effect.forkScoped(asked);
        expect(
          yield* Effect.timeoutOption(Fiber.await(held), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetGo');
        expect((yield* Fiber.join(held)).hasSound).toBe(true);
      }).pipe(Effect.scoped, Effect.provide(layer)),
    ));
});
