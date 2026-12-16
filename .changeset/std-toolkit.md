---
'@kestack/std-toolkit': patch
---

A StdTable is now defined, made, then bound, and keeps its own snapshot inside itself. `sync` and `replica` are gone: `@kestack/replica-toolkit` replaces both.

**Breaking**

- Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/*` `2.0.0-beta.87`.

Tables

- Build a StdTable in three steps:
  1. `StdTable.define(name).primary(…).build()`, then its entities, which are now only descriptions.
  2. `StdTable.make(table, { tasks, settings })`, with every entity once. This is the value with operations.
  3. `SQLite.bind`, `IDB.bind`, `DynamoDB.bind` or `Memory.bind`, each giving a `layer` and a `setup`. They replace each adapter's `make`.
- Run `setup` yourself, with `Effect.runPromise`. It is the only place that enforces the schema.
- Reach entities through `entities`: `board.entities.tasks`. The table's name, keys and snapshot are under `meta`.
- Call `StdTable.scan`, `drift`, `reindex` and `dangerouslyRemoveAllItems` with the table, instead of as its methods.
- Transaction ops are under `tx`, such as `tx.insert` for `insertOp`. Hard deletes are under `danger`. A single entity's `put` is now `set`.
- `setUpFromSnapshot` is now `SQLite.setUpFromSnapshot`, and `SQLiteSetupConfig` is now `SQLiteConfig`. The `*Table` adapter types are now `*Binding`.
- `IDB.prune` is gone. List an app's databases with `IDB.databases` and `IDB.each`.
- Do not start an entity name with `__`.

Upgrading stored data

- Run `vitest -u` once: every committed table snapshot gains three entities of its own.
- SQLite, D1 and Durable Objects move their old contract into the table at the next setup. IndexedDB deletes its old `_std_contract` store, and a disposable store is wiped once and fetched again.
- `DeployGuard` is gone. Run `expectTableShippable` in CI instead.
- Give `DynamoDB.table` AWS's providers: `providers().pipe(Layer.provideMerge(AWS.providers()))`. It does not work under `alchemy dev` yet.

`/sync` and `/replica` are gone

Stay on `0.0.6` until you have moved to `@kestack/replica-toolkit`. `react`, `@tanstack/db`, `@tanstack/react-db` and `@kestack/kabuki` are no longer peers here.

| Before                                       | `@kestack/replica-toolkit`                                               |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| `createStdSync().collection`, `Replica.make` | `Replica.collection`, with `...stdEntity(Task)` from `/std-toolkit`      |
| `global`, `strategy`                         | `sync`                                                                   |
| `windows: { boardId: … }`                    | `partitions: [Partition.by(['boardId'], …)]`                             |
| `oldToNew`, `newToOld`                       | `Sync.oldToNew`, `Sync.newToOld`                                         |
| a name per person, a Key                     | a Group: `Replica.root().child('account')`, read with `.at({ account })` |
| `useLiveQuery`, `Query.make`                 | `Replica.query`, read in an Actor's `data`                               |
| `onUpdate`, `Action.make`                    | `Replica.mutation` with `optimistic`, `run` and `commit`                 |
| `Sync.idb()`, `Store.idb({ prefix })`        | `ReplicaIdb.layer({ prefix })`, or `ReplicaOpfs.layer` for SQLite files  |
| `Sync.memory()`, `Store.memory()`            | `ReplicaMemory.layer()`                                                  |
| `Sync.idb.list` and `remove`, `prune`        | a Group's `keep` and `clear`                                             |
| `after.meta._u`, a row's `_meta`             | `after._u`, and `_u` and `_d` beside the row's fields                    |
| `OnOutdated` from `/replica`                 | `OnOutdated` from `@kestack/std-toolkit/eschema`                         |

- Paced writes, `inOrder`, `strategy.make` and `settleWindow` have no replacement.
- `Sync.newToOld` stops after the newest page. `initialPages: Infinity` reads everything.
- The data is fetched again. Delete the old `std-sync:*` and `replica:*` databases with `indexedDB.deleteDatabase`.

**Minor**

- `/eschema` adds `describeWireType`, which describes a schema as it is sent in JSON, and `openUnion`, which it records on a union.
- `/db/sqlite/opfs` runs SQLite in a browser, in files every tab shares. It needs the optional peer `@sqlite.org/sqlite-wasm`. `/db/sqlite/opfs/testing` runs it in Node.
- `IDB.databases`, `IDB.each` and `IDB.under` list every database an app keeps, as a tree, and delete what the list no longer names. `OpfsSQLite` has the same three.
- `put` and `tx.put` store an Entity from another system as it is. The newer `_u` wins.
- `SQLite.bind` takes `setup: 'onFirstUse'`, which sets the table up before its first read or write.
- A query takes `consistent` for a strongly consistent read.
- `StdTableService`, `StdTable.storedSnapshot`, `SnapshotUnreadable` and `DynamoDB.describeTable` are exported.

**Patch**

- A deleted IndexedDB database stays deleted, instead of coming back empty at the next read.
- An unchanged table is checked with one read.
- `D1.table` sets up under `alchemy dev` without failing with `SQLITE_BUSY`.
- `D1.table` and `DynamoDB.table` keep the order a table declares its local indexes in.
