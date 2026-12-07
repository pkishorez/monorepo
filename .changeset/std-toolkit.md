---
'@kestack/std-toolkit': patch
---

The Replica is rebuilt on TanStack DB 1.0 RC live queries read through Kabuki, every table keeps its own snapshot inside itself, checked the same way everywhere, and a StdTable is defined, made, then bound.

**Breaking**

- A StdTable is built in three steps (ADR 0009). `StdTable.define(name).primary(…).build()` gives a table definition; entities are defined on it as before, but a built entity is a description with no operations; `StdTable.make(table, { tasks, settings })` gives the StdTable, the only value with operations: `board.tasks.insert(…)`, `board.transact(…)`. `make` throws when an entity defined on the table is left out of the record, comes from another table, or appears twice, and a record key cannot be a StdTable member name. What was `StdTable.make(name)` is `StdTable.define(name)`.
- Adapters bind a StdTable to one physical table: `SQLite.bind(table, { database, tableName?, mode })`, `IDB.bind(table, { database, storeName?, mode, onBackfill? })`, `DynamoDB.bind(table, { tableName, region, credentials, endpoint?, mode })` and `Memory.bind(table)` each give `layer` and `setup` from one config. They replace `SQLite.make`/`setup`, `IDB.make`/`setup`, `DynamoDB.make` and `Memory.make`. `setup` is the only place the schema is enforced; the layer never reads it. `DynamoDB.bind(…).setup` creates a missing table, refuses one whose keys differ from the code's (`SetupRefused` with the new reason `keys-differ`), and records the snapshot.
- `registeredEntities` is gone: a StdTable's `entities` lists its own snapshot entities, then the app's. `table.snapshot` is the table's snapshot, captured from code.
- Types renamed: `MemoryTable`, `SQLiteTable`, `IDBTable` and `DynamoDBTable` are `MemoryBinding`, `SQLiteBinding`, `IDBBinding` and `DynamoDBBinding`. `SQLiteSetupConfig` is gone: `SQLiteConfig` has `mode`. The `StdTable` type is `StdTable<Name, Entities, Primary, Lsis, Gsis>`.
- `/sync`: `syncStore` is the made StdTable; its entities are `syncStore.replicas`, `syncStore.replicaCursors` and `syncStore.syncStates`.
- `@kestack/std-toolkit/replica`: `Query`, `Action`, `Replica.build` and the `Replicas` actor are gone. `Replica` is `{ make, read, mutation }` and `Replicas` is only `{ layer }`: declare a Replica with `Replica.make`, read it with `Replica.read`, write with `Replica.mutation`, and bind Replicas to a Store with `Replicas.layer([…], store?)`.
- `Replica.make` takes the Gate, the GC Time and each Collection's `sync` (a Strategy, or with `by` one per Window), and the Replica it gives is a Capability of its own with `at(key)`.
- `/replica/idb`: `Store.idb({ prefix })` is `IdbStore.make({ name })`. Each Instance is its own database under the new name, so the old `replica:*` IndexedDB databases are left behind and the data is fetched again.
- `/replica/memory`: `Store.memory()` is `MemoryStore.make()`.
- `/db/idb`: `IDB.prune({ prefix, keep })` is gone. List every database an app keeps instead, with `IDB.databases` and `IDB.each`, and let a group `keep` its ids.
- `/replica` needs a `@kestack/kabuki` that has `@kestack/kabuki/query`.
- Peers `@tanstack/db` and `@tanstack/react-db` are now `^1.0.0-rc.1.6`, for `/replica` and `/sync` alike.
- Peer `effect` is now `^4.1.5`, and `alchemy` and `@alchemy.run/*` are `2.0.0-beta.87`.
- Every StdTable holds `__snapshot`, `__snapshot_entity` and `__snapshot_version`, and entity names starting `__` are reserved. Table-wide reads and change notices skip them. Every committed table snapshot file gains them: run `vitest -u` once.
- The Stored contract (`_std_contract`) and the Deployed contract in Alchemy state are gone. SQLite files, D1 and Durable Objects move the old contract into the table on the next setup or deploy. IndexedDB deletes the old `_std_contract` store on first open, so a disposable store from before is wiped once and fetched again.
- `DeployGuard` and `DeployGuard.table` are removed from `/alchemy`. A Durable Object or IndexedDB table is checked when it is set up; to catch a breaking change before it ships, run `expectTableShippable` in CI. The next deploy deletes the old `StdToolkit.DeployGuard` and `StdToolkit.SnapshotGuard` resources.
- `DynamoDB.table` is three resources (`<id>SnapshotCheck`, the table, `<id>SnapshotRecord`) and needs AWS's providers under std-toolkit's: `providers().pipe(Layer.provideMerge(AWS.providers()))`. An existing table's first deploy records the code's snapshot. It does not work under `alchemy dev` yet.
- `D1.table` and `DynamoDB.table` keep the order a table declares its local secondary indexes in.
- `SQLite.setup` is now asynchronous, as it hashes through WebCrypto: run it with `Effect.runPromise`, not `Effect.runSync`.

**Minor**

- `IDB.databases(names, groups)`, from `/db/idb`: every database an app keeps, listed once, one level at a time, as the static `list` of a Service typed `IDBLevel<typeof list>`; `IDB.under(Databases, root, { indexedDB?, fresh? })` is its Layer, every name under `root`, the root emptied first when `fresh`. `IDB.each(names, groups)` is a group with one copy per id: `at(id)` gives a copy, whose `database(name)` opens only what the list names, and `keep(ids)` deletes every other id with all under it, and every name the list no longer has. A Capability typed `IDBLevel<typeof Databases.list.groups.account>` hands a level below only its own copy. A name, group or id that is empty or holds `:` throws. `IDB.under(…, { tidy: true })` deletes, as the Layer is built, the database named `root` and every one under it the list does not name. A delete another tab holds open fails at once instead of waiting.
- `Replica.read` is a named live query an Actor reads through its `data` as a `QueryResult`; `Replica.mutation` is an optimistic action run as an Effect, keeping the Backend's answer with `put`.
- Replica Windows load from IndexedDB on demand, every tab hears writes through the StdTable's Broadcaster, and one Web Lock per scope decides which tab fetches.
- A keyed entity's `put` and `putOp` store an Entity from another system as it is, keeping its `_u` and `_d`: the newer `_u` wins, an older one is skipped, and a version newer than the code knows fails with `NewerVersion`.
- `StdTableService` is exported from `/db` as a value: `StdTableService(table.logicalName)` is the Context key of a StdTable, what its operations need and its `bind` gives, so an Actor or Layer can require one table by its name.
- `storedTableSnapshot(table)` and every table's read-only `storedSnapshot`, from `/db`: the snapshot and mode a table keeps, or `null` before any setup. `SnapshotUnreadable` is exported too.
- `DynamoDB.describeTable(config)`, from `/db/dynamodb`: the physical table's keys and indexes, or `undefined` when it does not exist.
- `consistent` on the StdTable query request: a strongly consistent query, which DynamoDB refuses on a global secondary index.

**Patch**

- An unchanged table is checked on one read, by the hash its `__snapshot` keeps.
- `D1.table` sends its setup queries one at a time, so a new local table sets up under `alchemy dev` instead of failing with `SQLITE_BUSY`.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing that does not ask for it changes.
- READMEs link the proofs their examples come from, replacing links to story files that no longer exist.
