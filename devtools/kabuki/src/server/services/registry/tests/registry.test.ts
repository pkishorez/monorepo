import { Effect, Fiber, Stream } from 'effect';
import * as TestClock from 'effect/testing/TestClock';
import { describe, expect, it } from 'vitest';
import type { TabClient } from '../../../rpc/contract/index.ts';
import { Registry } from '../contract/index.ts';
import { registryLayer, unique } from '../real/index.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Registry>) =>
  Effect.runPromise(Effect.provide(effect, registryLayer));

const client = {} as TabClient;

const asked = (name: string) => ({
  name,
  app: 'Diary',
  environment: 'localhost:5173',
  url: 'http://localhost:5173/',
  origin: 'http://localhost:5173',
  client,
});

describe('unique', () => {
  it('keeps a free name, and adds the first free -2, -3 on a clash', () => {
    expect(unique('diary', new Set())).toBe('diary');
    expect(unique('diary', new Set(['diary']))).toBe('diary-2');
    expect(unique('diary', new Set(['diary', 'diary-2']))).toBe('diary-3');
    expect(unique('diary', new Set(['diary', 'diary-3']))).toBe('diary-2');
  });
});

describe('Registry', () => {
  it('names each one uniquely, and frees a name once it has left', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Registry;
        const one = yield* sessions.add(asked('diary'));
        const two = yield* sessions.add(asked('diary'));
        expect([one.name, two.name]).toEqual(['diary', 'diary-2']);
        expect(one.connectedAt).toBeTypeOf('number');

        yield* sessions.left(one);
        expect((yield* sessions.list).map((one) => one.name)).toEqual([
          'diary-2',
        ]);
        expect(yield* sessions.find('diary')).toBeUndefined();
        expect((yield* sessions.add(asked('diary'))).name).toBe('diary');
      }),
    ));

  it('lets go of only the one it is given, not another come since under its name', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Registry;
        const old = yield* sessions.add(asked('diary'));
        yield* sessions.left(old);
        const kept = yield* sessions.add(asked('diary'));
        yield* sessions.left(old);
        expect(yield* sessions.find('diary')).toBe(kept);
      }),
    ));

  it('moves one to another page, and still lets it go after', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Registry;
        const one = yield* sessions.add(asked('diary'));
        yield* sessions.moved(one, 'http://localhost:5173/items/1');
        expect((yield* sessions.find('diary'))?.url).toBe(
          'http://localhost:5173/items/1',
        );
        yield* sessions.left(one);
        expect(yield* sessions.list).toEqual([]);
      }),
    ));

  it('streams the list now and after every change, and says when one is gone', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Registry;
        const seen = yield* sessions.watch.pipe(
          Stream.map((list) => list.map((one) => one.name)),
          Stream.take(4),
          Stream.runCollect,
          Effect.forkChild,
        );
        yield* Effect.yieldNow;
        const one = yield* sessions.add(asked('diary'));
        const gone = yield* Effect.forkChild(sessions.gone(one));
        yield* sessions.add(asked('shop'));
        yield* sessions.left(one);
        yield* Fiber.join(gone);
        expect(Array.from(yield* Fiber.join(seen))).toEqual([
          [],
          ['diary'],
          ['diary', 'shop'],
          ['diary', 'shop'],
        ]);
      }),
    ));

  it('shows one that left for a minute, unless it comes back', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Registry;
        const shown = sessions.watch.pipe(
          Stream.runHead,
          Effect.map((list) =>
            (list._tag === 'Some' ? list.value : []).map(({ name, leftAt }) => [
              name,
              leftAt === null ? 'here' : 'left',
            ]),
          ),
        );
        const diary = yield* sessions.add(asked('diary'));
        const shop = yield* sessions.add(asked('shop'));
        yield* sessions.left(diary);
        yield* sessions.left(shop);
        expect(yield* sessions.list).toEqual([]);
        yield* sessions.add(asked('diary'));
        expect(yield* shown).toEqual([
          ['shop', 'left'],
          ['diary', 'here'],
        ]);
        yield* TestClock.adjust('59 seconds');
        expect(yield* shown).toHaveLength(2);
        yield* TestClock.adjust('1 second');
        expect(yield* shown).toEqual([['diary', 'here']]);
      }).pipe(Effect.provide(TestClock.layer())),
    ));
});
