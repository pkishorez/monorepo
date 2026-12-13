import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { QueryCache, type QueryStore } from '@kestack/kabuki/query';
import { ReplicaError, Store } from '@kestack/std-toolkit/replica';
import { Phone } from '../../services/phone/contract/index.ts';
import { pruned } from '../logic/commands.ts';

const pruning = (prune: Effect.Effect<ReadonlyArray<string>, ReplicaError>) => {
  let cleared = 0;
  const answers: QueryStore = {
    load: Effect.succeed([]),
    save: () => Effect.void,
    clear: Effect.sync(() => void (cleared += 1)),
  };
  const kept: Array<ReadonlyArray<string>> = [];
  return Effect.gen(function* () {
    yield* pruned(['ada']);
    return { cleared, kept };
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        QueryCache.layer({ store: answers }),
        Layer.succeed(Store, {
          prune: () => prune,
        } as unknown as Store['Service']),
        Layer.succeed(Phone, {
          keepAccounts: (keep: ReadonlyArray<string>) =>
            Effect.sync(() => void kept.push(keep)),
        } as unknown as Phone['Service']),
      ),
    ),
    Effect.runPromise,
  );
};

describe('pruning the accounts signed out here', () => {
  it('drops the saved Query answers once an account’s data went, as a sign-out asked here does', async () => {
    expect(await pruning(Effect.succeed(['listing/grace']))).toEqual({
      cleared: 1,
      kept: [['ada']],
    });
  });

  it('drops them when what is kept here could not be read', async () => {
    const failed = await pruning(
      Effect.fail(new ReplicaError({ message: 'blocked', cause: null })),
    );
    expect(failed.cleared).toBe(1);
  });

  it('keeps them when every account here is still signed in', async () => {
    expect((await pruning(Effect.succeed([]))).cleared).toBe(0);
  });
});
