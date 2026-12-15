import { Effect, Layer } from 'effect';
import { expect, it } from 'vitest';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { LastTab } from '../../replica/index.ts';
import { Phone } from '../../services/phone/contract/index.ts';
import { pruned } from '../logic/commands.ts';

it('drops what is kept for every account but those still signed in, here and on the phone', async () => {
  const kept: Array<ReadonlyArray<string>> = [];
  const tables = await Effect.gen(function* () {
    yield* LastTab.effect.upsert({ account: 'ada' }, [
      { id: 'tab', tab: 'settings' },
    ]);
    yield* LastTab.effect.upsert({ account: 'grace' }, [
      { id: 'tab', tab: 'settings' },
    ]);
    yield* pruned(['ada']);
    const storage = yield* ReplicaStorage;
    return yield* storage.list('');
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        LastTab.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        Layer.succeed(Phone, {
          keepAccounts: (keep: ReadonlyArray<string>) =>
            Effect.sync(() => void kept.push(keep)),
        } as unknown as Phone['Service']),
      ),
    ),
    Effect.scoped,
    Effect.runPromise,
  );
  expect(tables).toEqual(['account/ada/tab']);
  expect(kept).toEqual([['ada']]);
});
