import { Effect, Exit, Fiber, Layer, Option, Stream } from 'effect';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Downloads } from '../../downloads/contract/index.ts';
import { downloads } from '../../downloads/fake/index.ts';
import { AppCode } from '../contract/index.ts';
import { appCode } from '../fake/index.ts';
import { keptAppCodeLayer } from '../real/index.ts';

const code = (version: string) =>
  Effect.flatMap(AppCode, ({ get }) => get({ id: 'todos', version }));

const cloud = { isAway: false };

beforeAll(() =>
  vi.stubGlobal('fetch', () =>
    cloud.isAway
      ? Promise.reject(new TypeError('Failed to fetch'))
      : Promise.resolve(
          Response.json({ sha256: { 'ui.mjs': 'a'.repeat(64) } }),
        ),
  ),
);

describe('real', () => {
  const run = <A, E>(checks: Effect.Effect<A, E, AppCode | Downloads>) => {
    const world = FakeWorld.make([downloads]);
    return Effect.runPromise(
      Effect.provide(
        checks,
        keptAppCodeLayer('https://cloud.test').pipe(
          Layer.provideMerge(world.layer),
        ),
      ),
    );
  };

  const kept = Effect.flatMap(Downloads, ({ list }) =>
    Effect.map(Stream.runHead(list), (all) =>
      Option.getOrThrow(all).map(({ id }) => id),
    ),
  );

  it('keeps one version of an App, and opens it with Cloud away', () =>
    run(
      Effect.gen(function* () {
        yield* code('0.0.1');
        yield* code('0.0.2');
        expect(yield* kept).toEqual(['code:todos@0.0.2']);
        cloud.isAway = true;
        const blob = yield* code('0.0.2');
        expect(yield* Effect.promise(() => blob.text())).toContain(
          '/releases/apps/todos/0.0.2/ui.mjs',
        );
        expect(Exit.isFailure(yield* Effect.exit(code('0.0.3')))).toBe(true);
        expect(yield* kept).toEqual(['code:todos@0.0.2']);
      }),
    ));
});

describe('fake', () => {
  const world = FakeWorld.make([appCode]);
  const press = (control: string) =>
    Effect.orDie(world.control('appCode', control, {}));

  it('holds a download back, and has what it got while Cloud is away', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        yield* press('HoldAppCode');
        const getting = yield* Effect.forkChild(code('0.0.1'));
        expect(
          yield* Effect.timeoutOption(Fiber.join(getting), '30 millis'),
        ).toEqual(Option.none());
        yield* press('LetAppCodeGo');
        yield* Fiber.join(getting);
        yield* press('TakeAppCodeAway');
        yield* code('0.0.1');
        expect(Exit.isFailure(yield* Effect.exit(code('0.0.2')))).toBe(true);
      }).pipe(Effect.provide(world.layer)),
    ));
});
