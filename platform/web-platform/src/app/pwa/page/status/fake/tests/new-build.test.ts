import { Context, Effect, Layer, type Scope, Stream } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { OnOutdated } from '@kestack/std-toolkit/eschema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newBuild, type NewBuildState } from '../index.ts';
import { MOVING, RELOAD_AFTER } from '../layer.ts';

const worldOf = () => FakeWorld.make([newBuild]);
type World = ReturnType<typeof worldOf>;

const page = () => {
  const seen = { said: [] as Array<string>, reloads: 0 };
  vi.stubGlobal('window', { location: { reload: () => void seen.reloads++ } });
  vi.stubGlobal('document', {
    createElement: () => ({ setAttribute: () => {}, dataset: {}, style: {} }),
    body: {
      append: ({ textContent }: Node) => void seen.said.push(textContent!),
    },
  });
  return seen;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const run = <A, E>(
  body: (
    world: World,
    toNewest: Effect.Effect<void>,
    seen: ReturnType<typeof page>,
  ) => Effect.Effect<A, E, Scope.Scope>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const seen = page();
        const world = worldOf();
        const built = yield* Layer.build(world.layer);
        return yield* body(world, Context.get(built, OnOutdated), seen);
      }),
    ),
  );

const newer = (world: World) =>
  Stream.runHead(world.fakes).pipe(
    Effect.map((found) =>
      found._tag === 'Some'
        ? (found.value[0]!.value as NewBuildState).newer
        : null,
    ),
  );

const pass = (ms: number) =>
  Effect.promise(() => vi.advanceTimersByTimeAsync(ms));

describe('the New build fake', () => {
  it('waits for a newer build, then moves to it and reloads', () =>
    run((world, toNewest, seen) =>
      Effect.gen(function* () {
        yield* toNewest;
        yield* pass(RELOAD_AFTER);
        expect(seen).toEqual({ said: [], reloads: 0 });
        yield* world.control('newBuild', 'PutOutNewerBuild', {});
        yield* pass(RELOAD_AFTER);
        expect(seen.reloads).toBe(1);
        expect(seen.said).toEqual([MOVING]);
        expect(yield* newer(world)).toBe(false);
      }),
    ));

  it('moves once per page load, however often it is asked', () =>
    run((world, toNewest, seen) =>
      Effect.gen(function* () {
        yield* world.control('newBuild', 'PutOutNewerBuild', {});
        yield* toNewest;
        yield* toNewest;
        yield* pass(RELOAD_AFTER);
        expect(seen.reloads).toBe(1);
        yield* world.control('newBuild', 'PutOutNewerBuild', {});
        yield* toNewest;
        yield* pass(RELOAD_AFTER);
        expect(seen.reloads).toBe(1);
        expect(yield* newer(world)).toBe(true);
      }),
    ));
});
