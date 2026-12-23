import { Effect, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { NewBuild } from '../contract/index.ts';
import { newBuild } from '../fake/index.ts';

describe('fake', () => {
  it('says when a newer build is ready, until it is taken', () => {
    const world = FakeWorld.make([newBuild]);
    return Effect.runPromise(
      Effect.gen(function* () {
        const { isReady, take } = yield* NewBuild;
        const now = Effect.map(Stream.runHead(isReady), Option.getOrThrow);
        expect(yield* now).toBe(false);
        yield* world.control('newBuild', 'PublishPage', {});
        expect(yield* now).toBe(true);
        yield* take;
        expect(yield* now).toBe(false);
      }).pipe(Effect.provide(world.layer)),
    );
  });
});
