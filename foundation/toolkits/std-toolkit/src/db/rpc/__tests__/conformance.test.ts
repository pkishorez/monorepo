import { Migrations } from '../../migrations/index.js';
import 'fake-indexeddb/auto';
import { Effect, Layer } from 'effect';
import { RpcTest } from 'effect/rpc';
import {
  conformanceTable as table,
  runStorageConformance,
} from '../../std-table/__tests__/conformance/index.js';
import { IDB } from '../../idb/index.js';
import { SQLite } from '../../sqlite/index.js';
import { NodeSQLite } from '../../sqlite/drivers/node/index.js';
import { StdTableRpc } from '../index.js';

const remote = (host: Parameters<typeof StdTableRpc.handlers>[0]) =>
  Layer.unwrap(
    Effect.flatMap(RpcTest.makeClient(StdTableRpc.group), (client) =>
      Effect.as(
        StdTableRpc.setup(Migrations.make(table), {
          client,
          tableName: 'portable-conformance',
          mode: 'persistent',
        }),
        StdTableRpc.layer(table, { client, tableName: 'portable-conformance' }),
      ),
    ),
  ).pipe(Layer.provide(StdTableRpc.handlers(host)));

const database = () => IDB.database({ name: crypto.randomUUID() });
runStorageConformance({
  name: 'RPC, prepared SQLite',
  makeLayer: () => {
    const sqlite = NodeSQLite.database({ path: ':memory:' });
    return Layer.unwrap(
      Effect.as(
        SQLite.setup(Migrations.make(table), {
          database: sqlite,
          tableName: 'portable-conformance',
          mode: 'persistent',
        }),
        remote(
          StdTableRpc.prepared(
            table,
            SQLite.layer(table, {
              database: sqlite,
              tableName: 'portable-conformance',
            }),
          ),
        ),
      ),
    );
  },
});
runStorageConformance({
  name: 'RPC, client-defined IndexedDB',
  makeLayer: () => remote(IDB.storage({ database: database() })),
});
