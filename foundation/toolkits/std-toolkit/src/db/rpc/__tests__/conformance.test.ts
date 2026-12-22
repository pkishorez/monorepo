import 'fake-indexeddb/auto';
import { Effect, Layer } from 'effect';
import { RpcTest } from 'effect/rpc';
import {
  conformanceTable as table,
  runConformanceSuite,
} from '../../std-table/__tests__/conformance.js';
import { DynamoDB } from '../../dynamodb/index.js';
import { IDB } from '../../idb/index.js';
import { Memory } from '../../memory/index.js';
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
runConformanceSuite({
  name: 'RPC, prepared Memory',
  makeLayer: () => remote(StdTableRpc.prepared(table, Memory.bind(table))),
});
runConformanceSuite({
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
runConformanceSuite({
  name: 'RPC, prepared IndexedDB',
  makeLayer: () =>
    remote(
      StdTableRpc.prepared(
        table,
        IDB.bind(table, { database: database(), mode: 'persistent' }),
      ),
    ),
});
runConformanceSuite({
  name: 'RPC, client-defined IndexedDB',
  makeLayer: () => remote(IDB.storage({ database: database() })),
});

const endpoint = process.env.DYNAMODB_LOCAL_ENDPOINT;
if (endpoint)
  runConformanceSuite({
    name: 'RPC, prepared DynamoDB Local',
    makeLayer: () => {
      const config = {
        tableName: 'rpc-' + crypto.randomUUID(),
        region: 'local',
        endpoint,
        credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
      };
      const binding = DynamoDB.bind(table, { ...config, mode: 'disposable' });
      return Layer.unwrap(
        Effect.as(
          DynamoDB.createTable(table, config),
          remote(StdTableRpc.prepared(table, binding)),
        ),
      );
    },
  });
