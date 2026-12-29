import 'fake-indexeddb/auto';
import { Effect, Layer } from 'effect';
import { RpcTest } from 'effect/rpc';
import { ReplicaIdb } from '../../idb.js';
import { storageSuite } from '../../tests/suite.js';
import { ReplicaRpc } from '../index.js';
import type { ReplicaStorage } from '../../../contract/index.js';

const remote = (storage: Layer.Layer<ReplicaStorage>) =>
  Layer.unwrap(
    Effect.map(RpcTest.makeClient(ReplicaRpc.group), ReplicaRpc.layer),
  ).pipe(Layer.provide(ReplicaRpc.handlers(storage)));

storageSuite('Replica RPC over IDB', () => ({
  tab: (prefix) => remote(ReplicaIdb.layer({ prefix })),
}));
