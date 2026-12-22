import { Deferred, Effect, Exit, Scope } from 'effect';
import { RpcTest } from 'effect/rpc';
import { expect } from 'vitest';
import { ReplicaMemory } from '../../memory.js';
import { live, storageOf } from '../../tests/suite.js';
import { ReplicaRpc } from '../index.js';

live('closing a connection releases its lock and open table', () =>
  Effect.gen(function* () {
    const shared = ReplicaMemory.shared();
    const other = yield* storageOf(shared.layer());
    const connection = yield* Scope.make();
    const held = yield* Deferred.make<void>();
    const serve = Effect.gen(function* () {
      const client = yield* RpcTest.makeClient(ReplicaRpc.group);
      const store = yield* storageOf(ReplicaRpc.layer(client));
      yield* store.open({ path: 'tasks', shape: '1', indexes: [] });
      yield* store.lock(
        'sync',
        Effect.andThen(Deferred.succeed(held, undefined), Effect.never),
      );
    }).pipe(Effect.provide(ReplicaRpc.handlers(shared.layer())));
    yield* Effect.forkIn(Effect.scoped(serve), connection);
    yield* Deferred.await(held);
    yield* Scope.close(connection, Exit.void);
    expect(yield* other.lock('sync', Effect.succeed('released'))).toBe(
      'released',
    );
    yield* other.remove('');
    expect(yield* other.list('')).toEqual([]);
  }),
);
