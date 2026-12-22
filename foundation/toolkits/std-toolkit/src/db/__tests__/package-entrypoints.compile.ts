import type { Context, Layer } from 'effect';
import {
  StdTable,
  StdTableService,
  type TableDefinition,
} from '@kestack/std-toolkit/db';
import type { DynamoDBConfig } from '@kestack/std-toolkit/db/dynamodb';
import type { IDBConfig } from '@kestack/std-toolkit/db/idb';
import { Memory, type MemoryBinding } from '@kestack/std-toolkit/db/memory';
import type { RpcConfig } from '@kestack/std-toolkit/db/rpc';
import type { SQLiteConfig } from '@kestack/std-toolkit/db/sqlite';
import type {
  BetterSQLite3Config,
  BetterSQLite3Driver,
} from '@kestack/std-toolkit/db/sqlite/better-sqlite3';
import type {
  BunSQLiteConfig,
  BunSQLiteDriver,
} from '@kestack/std-toolkit/db/sqlite/bun';
import type {
  DurableObjectSQLiteConfig,
  DurableObjectSQLiteDriver,
} from '@kestack/std-toolkit/db/sqlite/durable-object';
import type {
  NodeSQLiteConfig,
  NodeSQLiteDriver,
} from '@kestack/std-toolkit/db/sqlite/node';

const definition: TableDefinition<'people'> = StdTable.define('people')
  .primary('pk', 'sk')
  .build();
const people = StdTable.make(definition, {});
const memory: MemoryBinding<'people'> = Memory.bind(people);
const stored = StdTable.storedSnapshot(people);
const peopleKey: Context.Key<
  StdTableService<'people'>,
  StdTableService<'people'>
> = StdTableService(people.meta.logicalName);
const bound: Layer.Layer<Context.Service.Identifier<typeof peopleKey>> =
  memory.layer;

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

export { bound, definition, memory, stored, type PackageEntrypoints };
