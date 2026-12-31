import type { Context, Layer } from 'effect';
import {
  StdTable,
  StdTableService,
  type TableDefinition,
} from '@kestack/std-toolkit/table';
import type { DynamoDBConfig } from '@kestack/std-toolkit/dynamodb';
import type { IDBConfig } from '@kestack/std-toolkit/idb';
import { Memory } from '@kestack/std-toolkit/memory';
import type { RpcConfig } from '@kestack/std-toolkit/rpc';
import type { SQLiteConfig } from '@kestack/std-toolkit/sqlite';
import type {
  BetterSQLite3Config,
  BetterSQLite3Driver,
} from '@kestack/std-toolkit/sqlite/better-sqlite3';
import type {
  BunSQLiteConfig,
  BunSQLiteDriver,
} from '@kestack/std-toolkit/sqlite/bun';
import type {
  DurableObjectSQLiteConfig,
  DurableObjectSQLiteDriver,
} from '@kestack/std-toolkit/sqlite/durable-object';
import type {
  NodeSQLiteConfig,
  NodeSQLiteDriver,
} from '@kestack/std-toolkit/sqlite/node';

const definition: TableDefinition<'people'> = StdTable.define('people')
  .primary('pk', 'sk')
  .build();
const people = StdTable.make(definition, {});
const stored = StdTable.storedSnapshot(people);
const peopleKey: Context.Key<
  StdTableService<'people'>,
  StdTableService<'people'>
> = StdTableService(people.meta.logicalName);
const bound: Layer.Layer<Context.Service.Identifier<typeof peopleKey>> =
  Memory.layer(people);

type PackageEntrypoints =
  | BetterSQLite3Config
  | BetterSQLite3Driver
  | BunSQLiteConfig
  | BunSQLiteDriver
  | DurableObjectSQLiteConfig
  | DurableObjectSQLiteDriver
  | DynamoDBConfig
  | IDBConfig
  | NodeSQLiteConfig
  | NodeSQLiteDriver
  | RpcConfig
  | SQLiteConfig;

export { bound, definition, stored, type PackageEntrypoints };
