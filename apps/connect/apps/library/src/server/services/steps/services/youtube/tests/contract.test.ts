import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Fiber, Layer, Option } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ToolGone } from '../../../../programs/contract/index.ts';
import { programsLayer } from '../../../../programs/real/index.ts';
import { Youtube, YoutubeFailed } from '../contract/index.ts';
import { youtube } from '../fake/index.ts';
import { youtubeLayer } from '../real/index.ts';

const ZOO = 'jNQXAC9IVRw';
const MARS = 'T3-3RHYGjX4';

const isOnline = process.env['LIBRARY_ONLINE'] === '1';

const folder = () => mkdtempSync(join(tmpdir(), 'youtube-'));

const keepsTheContract = (layer: Layer.Layer<Youtube>) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Youtube | Scope.Scope>) =>
    Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

  it('describes a video, with its picture', () =>
    run(
      Effect.gen(function* () {
        const { describe } = yield* Youtube;
        const found = yield* describe(ZOO, folder());
        expect(found.title).not.toBe('');
        expect(found.channel).not.toBe('');
        expect(found.seconds).toBeGreaterThan(0);
        expect(existsSync(found.picture!)).toBe(true);
      }),
    ));

  it('downloads it into the folder given, telling how far it is', () =>
    run(
      Effect.gen(function* () {
        const { download } = yield* Youtube;
        const into = folder();
        const told: Array<number> = [];
        const file = yield* download(ZOO, into, (fraction) =>
          Effect.sync(() => void told.push(fraction)),
        );
        expect(file.startsWith(into)).toBe(true);
        expect(existsSync(file)).toBe(true);
        expect(told.at(-1)).toBe(1);
        expect(told).toEqual([...told].sort((one, other) => one - other));
      }),
    ));
};

describe.skipIf(!isOnline)('real', { timeout: 60_000 }, () => {
  const layer = Layer.provide(youtubeLayer, programsLayer);
  keepsTheContract(layer);

  it('reads the captions of a video', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { captions } = yield* Youtube;
        const words = yield* captions(MARS, folder());
        expect(words.map(({ text }) => text).join(' ')).toContain(
          'life on Mars',
        );
      }).pipe(Effect.provide(layer)),
    ));

  it('gives no captions when the language spoken is not known', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { captions } = yield* Youtube;
        expect(yield* captions(ZOO, folder())).toEqual([]);
      }).pipe(Effect.provide(layer)),
    ));

  it('says why a video cannot be had', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { describe } = yield* Youtube;
        const failed = yield* Effect.flip(describe('aaaaaaaaaaa', folder()));
        expect(failed).toBeInstanceOf(YoutubeFailed);
      }).pipe(Effect.provide(layer)),
    ));
});

describe('fake', () => {
  const world = FakeWorld.make([youtube()]);
  const layer = Layer.provide(world.layer, NodeServices.layer);
  const press = (control: string, payload: unknown = {}) =>
    world.control('youtube', control, payload);

  keepsTheContract(layer);

  it('fails, loses its program, holds and lets go', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { captions } = yield* Youtube;
        const asked = captions(ZOO, '');
        yield* press('Break', { why: 'This video is private' });
        expect(yield* Effect.flip(asked)).toEqual(
          new YoutubeFailed({ why: 'This video is private' }),
        );
        yield* press('LoseTool', { tool: 'yt-dlp', state: 'Missing' });
        expect(yield* Effect.flip(asked)).toBeInstanceOf(ToolGone);
        yield* press('Mend');
        yield* press('Hold', { call: 'captions' });
        const held = yield* Effect.forkScoped(asked);
        expect(
          yield* Effect.timeoutOption(Fiber.await(held), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetGo');
        expect(yield* Fiber.join(held)).toEqual([]);
      }).pipe(Effect.scoped, Effect.provide(layer)),
    ));
});
