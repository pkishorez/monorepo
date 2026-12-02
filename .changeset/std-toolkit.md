---
'@kestack/std-toolkit': patch
---

The Replica is rebuilt on TanStack DB 1.0 RC live queries read through Kabuki, and every table keeps its own snapshot inside itself, checked the same way everywhere.

**Breaking**

- `@kestack/std-toolkit/replica`: `Query`, `Action`, `Replica.build` and the `Replicas` actor are gone. `Replica` is `{ make, read, mutation }` and `Replicas` is only `{ layer }`: declare a Replica with `Replica.make`, read it with `Replica.read`, write with `Replica.mutation`, and bind Replicas to a Store with `Replicas.layer([…], store?)`.
- `Replica.make` takes the Gate, the GC Time and each Collection's `sync` (a Strategy, or with `by` one per Window), and the Replica it gives is a Capability of its own with `at(key)`.
- `/replica/idb`: `Store.idb({ prefix })` is `IdbStore.make({ name })`. Each Instance is its own database under the new name, so the old `replica:*` IndexedDB databases are left behind and the data is fetched again.
- `/replica/memory`: `Store.memory()` is `MemoryStore.make()`.
- `/replica` needs a `@kestack/kabuki` that has `@kestack/kabuki/query`.
- Peers `@tanstack/db` and `@tanstack/react-db` are now `^1.0.0-rc.1.6`, for `/replica` and `/sync` alike.
- Peer `effect` is now `^4.1.5`, and `alchemy` and `@alchemy.run/*` are `2.0.0-beta.87`.
- Every StdTable registers `__snapshot`, `__snapshot_entity` and `__snapshot_version`, and entity names starting `__` are reserved. Table-wide reads and change notices skip them. Every committed table snapshot file gains them: run `vitest -u` once.
- The Stored contract (`_std_contract`) and the Deployed contract in Alchemy state are gone. SQLite files, D1 and Durable Objects move the old contract into the table on the next setup or deploy. IndexedDB deletes the old `_std_contract` store on first open, so a disposable store from before is wiped once and fetched again.
- `DeployGuard` and `DeployGuard.table` are removed from `/alchemy`. A Durable Object or IndexedDB table is checked when it is set up; to catch a breaking change before it ships, run `expectTableShippable` in CI. The next deploy deletes the old `StdToolkit.DeployGuard` and `StdToolkit.SnapshotGuard` resources.
- `DynamoDB.table` is three resources (`<id>SnapshotCheck`, the table, `<id>SnapshotRecord`) and needs AWS's providers under std-toolkit's: `providers().pipe(Layer.provideMerge(AWS.providers()))`. An existing table's first deploy records the code's snapshot. It does not work under `alchemy dev` yet.
- `D1.table` and `DynamoDB.table` keep the order a table declares its local secondary indexes in.
- `SQLite.setup` is now asynchronous, as it hashes through WebCrypto: run it with `Effect.runPromise`, not `Effect.runSync`.

**Minor**

- `Replica.read` is a named live query an Actor reads through its `data` as a `QueryResult`; `Replica.mutation` is an optimistic action run as an Effect, keeping the Backend's answer with `put`.
- Replica Windows load from IndexedDB on demand, every tab hears writes through the StdTable's Broadcaster, and one Web Lock per scope decides which tab fetches.
- A keyed entity's `put` and `putOp` store an Entity from another system as it is, keeping its `_u` and `_d`: the newer `_u` wins, an older one is skipped, and a version newer than the code knows fails with `NewerVersion`.
- `storedTableSnapshot(table)` and every table's read-only `storedSnapshot`, from `/db`: the snapshot and mode a table keeps, or `null` before any setup. `SnapshotUnreadable` is exported too.
- `DynamoDB.describeTable(config)`, from `/db/dynamodb`: the physical table's keys and indexes, or `undefined` when it does not exist.
- `consistent` on the StdTable query request: a strongly consistent query, which DynamoDB refuses on a global secondary index.

**Patch**

- An unchanged table is checked on one read, by the hash its `__snapshot` keeps.
- `D1.table` sends its setup queries one at a time, so a new local table sets up under `alchemy dev` instead of failing with `SQLITE_BUSY`.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing that does not ask for it changes.
- READMEs link the proofs their examples come from, replacing links to story files that no longer exist.
