---
'@kestack/std-toolkit': patch
---

The Replica is rebuilt on TanStack DB 1.0 RC live queries, read through Kabuki. Every table now keeps its own snapshot inside itself, checked the same way everywhere. A StdTable is now defined, made, then bound.

**Breaking**

- Build a StdTable in three steps (ADR 0009): define, make, bind.
- Use `StdTable.define(name)` where you used `StdTable.make(name)`. `StdTable.define(name).primary(…).build()` gives a table definition.
- Define entities on the definition as before. A built entity is now only a description, with no operations.
- Call `StdTable.make(table, { tasks, settings })` to get the StdTable. It is the only value with operations, such as `board.tasks.insert(…)` and `board.transact(…)`.
- Pass every entity defined on the table to `make`, once each. `make` throws if one is missing, comes from another table, or appears twice. A record key cannot be a StdTable member name.
- Bind a StdTable to one physical table with an adapter. Each gives `layer` and `setup` from one config:
  - `SQLite.bind(table, { database, tableName?, mode })` replaces `SQLite.make` and `setup`.
  - `IDB.bind(table, { database, storeName?, mode, onBackfill? })` replaces `IDB.make` and `setup`.
  - `DynamoDB.bind(table, { tableName, region, credentials, endpoint?, mode })` replaces `DynamoDB.make`.
  - `Memory.bind(table)` replaces `Memory.make`.
- Run `setup` to enforce the schema. It is the only place that does. The layer never reads the schema.
- `DynamoDB.bind(…).setup` creates a missing table and records the snapshot. It refuses a table whose keys differ from the code's, with `SetupRefused` and the new reason `keys-differ`.
- Use a StdTable's `entities` instead of `registeredEntities`, which is gone. `entities` lists the table's own snapshot entities, then the app's.
- `table.snapshot` is the table's snapshot, captured from code.
- Rename types: `MemoryTable`, `SQLiteTable`, `IDBTable` and `DynamoDBTable` are now `MemoryBinding`, `SQLiteBinding`, `IDBBinding` and `DynamoDBBinding`.
- Use `SQLiteConfig`, which now has `mode`, instead of `SQLiteSetupConfig`, which is gone.
- The `StdTable` type is now `StdTable<Name, Entities, Primary, Lsis, Gsis>`.
- `/sync`: `syncStore` is now the made StdTable. Use its entities `syncStore.replicas`, `syncStore.replicaCursors` and `syncStore.syncStates`.
- `@kestack/std-toolkit/replica`: `Query`, `Action`, `Replica.build` and the `Replicas` actor are gone. `Replica` is now `{ make, read, mutation }`, and `Replicas` is only `{ layer }`.
  - Declare a Replica with `Replica.make`.
  - Read it with `Replica.read`.
  - Write with `Replica.mutation`.
  - Bind Replicas to a Store with `Replicas.layer([…], store?)`.
- Pass `Replica.make` the Gate, the GC Time and each Collection's `sync`: a Strategy, or one per Window with `by`. The Replica it gives is a Capability of its own, with `at(key)`.
- `/replica/idb`: use `IdbStore.make({ name })` instead of `Store.idb({ prefix })`. Each Instance is its own database under the new name. The old `replica:*` IndexedDB databases are left behind, and their data is fetched again.
- `/replica/memory`: use `MemoryStore.make()` instead of `Store.memory()`.
- `/db/idb`: `IDB.prune({ prefix, keep })` is gone. List every database the app keeps with `IDB.databases` and `IDB.each` instead, and let a group `keep` its ids.
- Use a `@kestack/kabuki` that has `@kestack/kabuki/query`. `/replica` needs it.
- Install `@tanstack/db` and `@tanstack/react-db` `^1.0.0-rc.1.6`. Both `/replica` and `/sync` need them.
- Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/*` `2.0.0-beta.87`.
- Run `vitest -u` once. Every StdTable now holds `__snapshot`, `__snapshot_entity` and `__snapshot_version`, so every committed table snapshot file gains them. Table-wide reads and change notices skip them.
- Do not start entity names with `__`. Those names are reserved.
- Expect the old stored contract to move. The Stored contract (`_std_contract`) and the Deployed contract in Alchemy state are gone. SQLite files, D1 and Durable Objects move the old contract into the table on the next setup or deploy.
- IndexedDB deletes the old `_std_contract` store on first open. A disposable store from before is wiped once and fetched again.
- Run `expectTableShippable` in CI to catch a breaking change before it ships. `DeployGuard` and `DeployGuard.table` are removed from `/alchemy`. A Durable Object or IndexedDB table is checked when it is set up. The next deploy deletes the old `StdToolkit.DeployGuard` and `StdToolkit.SnapshotGuard` resources.
- Provide AWS's providers under std-toolkit's for `DynamoDB.table`: `providers().pipe(Layer.provideMerge(AWS.providers()))`. `DynamoDB.table` is now three resources: `<id>SnapshotCheck`, the table and `<id>SnapshotRecord`.
- The first deploy of an existing DynamoDB table records the code's snapshot.
- `DynamoDB.table` does not work under `alchemy dev` yet.
- `D1.table` and `DynamoDB.table` keep the order in which a table declares its local secondary indexes.
- Run `SQLite.setup` with `Effect.runPromise`, not `Effect.runSync`. It is now asynchronous, because it hashes through WebCrypto.

**Minor**

- `IDB.databases(names, groups)`, from `/db/idb`, lists every database an app keeps, once each, one level at a time. The list is the static `list` of a Service typed `IDBLevel<typeof list>`.
- `IDB.under(Databases, root, { indexedDB?, fresh? })` is that Service's Layer. It covers every name under `root`, and empties the root first when `fresh` is set.
- `IDB.under(…, { tidy: true })` deletes, while the Layer is built, the database named `root` and every database under it that the list does not name.
- `IDB.each(names, groups)` is a group with one copy per id:
  - `at(id)` gives a copy. Its `database(name)` opens only what the list names, and its `nameOf(name)` gives that database's full name.
  - `keep(ids)` deletes every other id, with everything under it, and every name the list no longer has.
- A Capability typed `IDBLevel<typeof Databases.list.groups.account>` hands a lower level only its own copy.
- A listed name owns every database named under it with `/`. A Replica Store placed at a level with `IdbStore.make({ name: level.nameOf('replica') })` is kept with its id and deleted with it, by `keep` and by `tidy`.
- A name, group or id that is empty or contains `:` or `/` throws. A group cannot be named `database` or `nameOf`.
- A delete that another tab holds open fails at once instead of waiting.
- `Replica.read` is a named live query. An Actor reads it through its `data` as a `QueryResult`.
- `Replica.mutation` is an optimistic action run as an Effect. It keeps the Backend's answer with `put`.
- Replica Windows load from IndexedDB on demand.
- Every tab hears writes through the StdTable's Broadcaster.
- One Web Lock per scope decides which tab fetches.
- `wholeList({ schema, read })`, from `/replica`, is a Strategy for a Backend that answers with the whole list each time. It writes the rows that changed, writes rows gone from the list as deleted, and writes nothing for an equal list.
- A keyed entity's `put` and `putOp` store an Entity from another system as it is, keeping its `_u` and `_d`. The newer `_u` wins and an older one is skipped. A version newer than the code knows fails with `NewerVersion`.
- `StdTableService` is exported from `/db` as a value. `StdTableService(table.logicalName)` is a StdTable's Context key: what its operations need and what its `bind` gives. An Actor or Layer can require one table by its name.
- `storedTableSnapshot(table)` and every table's read-only `storedSnapshot`, from `/db`, give the snapshot and mode a table keeps, or `null` before any setup.
- `SnapshotUnreadable` is exported.
- `DynamoDB.describeTable(config)`, from `/db/dynamodb`, gives the physical table's keys and indexes, or `undefined` if it does not exist.
- The StdTable query request takes `consistent` for a strongly consistent query. DynamoDB refuses it on a global secondary index.

**Patch**

- An unchanged table is checked with one read, using the hash its `__snapshot` keeps.
- `D1.table` sends its setup queries one at a time. A new local table now sets up under `alchemy dev` instead of failing with `SQLITE_BUSY`.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.
- READMEs link to the proofs their examples come from, instead of story files that no longer exist.
- `/replica` exports the `CollectionNeeds` and `ReplicaId` types, so a package that exports a Replica can be built with declarations.
