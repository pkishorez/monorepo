import { Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica, ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { ReplicaError, Store } from '@kestack/std-toolkit/replica';
import { Phone } from '../../services/phone/contract/index.ts';
import { pruned } from '../logic/commands.ts';
import { AccountGroup } from '../logic/shared/index.ts';

const Notes = Replica.collection('notes', {
  group: AccountGroup,
  schema: Schema.Struct({ id: Schema.String }),
  id: 'id',
});

const pruning = (prune: Effect.Effect<ReadonlyArray<string>, ReplicaError>) => {
  const kept: Array<ReadonlyArray<string>> = [];
  return Effect.gen(function* () {
    yield* Notes.effect.upsert({ account: 'ada' }, [{ id: 'a' }]);
    yield* Notes.effect.upsert({ account: 'grace' }, [{ id: 'g' }]);
    yield* pruned(['ada']);
    const storage = yield* ReplicaStorage;
    return { tables: [...(yield* storage.list(''))].sort(), kept };
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        Notes.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        Layer.succeed(Store, {
          prune: () => prune,
        } as unknown as Store['Service']),
        Layer.succeed(Phone, {
          keepAccounts: (keep: ReadonlyArray<string>) =>
            Effect.sync(() => void kept.push(keep)),
        } as unknown as Phone['Service']),
      ),
    ),
    Effect.scoped,
    Effect.runPromise,
  );
};

describe('pruning the accounts signed out here', () => {
  it('drops what Replica keeps for the others once an account’s data went, as a sign-out asked here does', async () => {
    expect(await pruning(Effect.succeed(['listing/grace']))).toEqual({
      tables: ['account/ada/notes'],
      kept: [['ada']],
    });
  });

  it('drops it when what is kept here could not be read', async () => {
    const failed = await pruning(
      Effect.fail(new ReplicaError({ message: 'blocked', cause: null })),
    );
    expect(failed.tables).toEqual(['account/ada/notes']);
  });

  it('keeps it when every account here is still signed in', async () => {
    expect((await pruning(Effect.succeed([]))).tables).toEqual([
      'account/ada/notes',
      'account/grace/notes',
    ]);
  });
});
