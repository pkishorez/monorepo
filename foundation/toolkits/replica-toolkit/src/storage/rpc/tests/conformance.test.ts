import 'fake-indexeddb/auto';
import { Effect, Layer } from 'effect';
import { RpcTest } from 'effect/rpc';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import { ReplicaMemory } from '../../memory.js';
import { ReplicaIdb } from '../../idb.js';
import { ReplicaOpfs } from '../../opfs.js';
import { storageSuite } from '../../tests/suite.js';
import { ReplicaRpc } from '../index.js';
import type { ReplicaStorage } from '../../../contract/index.js';

const remote = (storage: Layer.Layer<ReplicaStorage>) =>
  Layer.unwrap(
    Effect.map(RpcTest.makeClient(ReplicaRpc.group), ReplicaRpc.layer),
  ).pipe(Layer.provide(ReplicaRpc.handlers(storage)));

storageSuite('Replica RPC over Memory', () => {
  const world = ReplicaMemory.shared();
  return { tab: (prefix) => remote(world.layer({ prefix })) };
});
storageSuite('Replica RPC over IDB', () => ({
  tab: (prefix) => remote(ReplicaIdb.layer({ prefix })),
}));
storageSuite('Replica RPC over OPFS', () => {
  const origin = testOrigin();
  return {
    tab: (prefix) =>
      remote(ReplicaOpfs.layer({ prefix, pool: origin.open().pool })),
  };
});
