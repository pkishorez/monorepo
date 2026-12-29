import 'fake-indexeddb/auto';
import { Effect, Layer } from 'effect';
import { RpcTest } from 'effect/rpc';
import {
  conformanceTable as table,
  runStorageConformance,
} from '../../std-table/__tests__/conformance/index.js';
import { IDB } from '../../idb/index.js';
import { SQLite } from '../../sqlite/index.js';
import { makeNodeSQLite } from '../../sqlite/drivers/node/index.js';
import { StdTableRpc } from '../index.js';

const remote = (host: Parameters<typeof StdTableRpc.handlers>[0]) =>
  Layer.unwrap(
    Effect.map(
      RpcTest.makeClient(StdTableRpc.group),
      (client) => StdTableRpc.bind(table, { client, mode: 'persistent' }).layer,
    ),
  ).pipe(Layer.provide(StdTableRpc.handlers(host)));

const database = () => IDB.database({ databaseName: crypto.randomUUID() });
runStorageConformance({
  name: 'RPC, prepared SQLite',
  makeLayer: () => {
    const binding = SQLite.bind(table, {
      database: makeNodeSQLite({ path: ':memory:' }),
      mode: 'persistent',
    });
    return Layer.unwrap(
      Effect.as(binding.setup, remote(StdTableRpc.prepared(table, binding))),
    );
  },
});
runStorageConformance({
  name: 'RPC, client-defined IndexedDB',
  makeLayer: () => remote(IDB.storage({ database: database() })),
});
