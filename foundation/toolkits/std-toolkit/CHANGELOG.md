# @kestack/std-toolkit

## 0.0.9

### Patch Changes

- [`e942cb8`](https://github.com/pkishorez/monorepo/commit/e942cb826948e84c71efc2956154078c6863da8e) Thanks [@pkishorez](https://github.com/pkishorez)! - Serve StdTable and Replica storage through an existing RPC group with `@kestack/std-toolkit/db/rpc` and `@kestack/replica-toolkit/rpc`. `IDB.storage` supports client-defined tables.

## 0.0.8

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`3abe2ee`](https://github.com/pkishorez/monorepo/commit/3abe2ee7ffb5c31eadef47475eb1f6be20ef4ea4) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - Every file in `dist` has a source map and every `.d.ts` a declaration map, so go-to-definition lands in the source it ships. Its tests are no longer in the package.
  - `better-sqlite3` is an optional peer: `/db/sqlite/better-sqlite3` imports it.

## 0.0.7

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - A StdTable is now defined, made, then bound, and keeps its own snapshot inside itself. `sync` and `replica` are gone: `@kestack/replica-toolkit` replaces both.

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

  - `/eschema` adds `describeWireType`, which describes a schema as it is sent in JSON.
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

## 0.0.6

### Patch Changes

- [#110](https://github.com/pkishorez/monorepo/pull/110) [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Child can tell its parent things (Emits), and an Update returns only what changed. **Breaking.**

  **New**

  - `emits` in a definition lists what an Actor may tell its parent. An Update returns `emit`, and the parent turns each into one of its own Messages:
    `Actor.child(LoginLive, { emits: { SignedIn: ({ user }) => ({ _tag: 'LoggedIn', user }) } })`.
    Use it instead of a Capability that exists only so a Child can call back. Each one shows in the History as its own entry.
  - `define` takes a Schema's fields directly: `model: { count: Schema.Number }`, `message: { Added: {}, Removed: { id: Schema.String } }`.

  **Breaking**

  - The Model is always a struct, and an Update's `model` holds only the fields that change: `{ model: { draft: text } }`. When nothing changes, the Model stays the same object and its Views don't redraw.
  - `state: { … }` → `states: { … }`.
  - `Router.app` → `Router.view`: `View.app(Router.view(router, AppView), { layer })`.
  - std-toolkit: `Replicas.child([…])` → `Actor.child(Replicas.actor([…]))`.

- Updated dependencies [[`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68), [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed), [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a), [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497)]:
  - @kestack/kabuki@0.0.5

## 0.0.5

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`8b4ff10`](https://github.com/pkishorez/monorepo/commit/8b4ff102bf78eb9bf94125e59b9657baafe0f19e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Every value Connect's RPC sends is an ESchema, so a newer side reads an older one.

  - `@kestack/std-toolkit`: an ESchema reads and migrates any known version, and fails a newer one with `OutdatedVersion`. New `eschemaOf`, and `OnOutdated` in `./replica`.
  - `@kestack/connect`: breaking: wire types are ESchemas; use `X.schema` for an Effect Schema. Calls fail with `VersionGap` when the two sides' versions don't match.
  - `@kestack/web-platform`: new `updateToNewest` in `./pwa`.
  - Code reloads to its newest build when it reads something newer, and says when a Connection is too old.

- Updated dependencies [[`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747), [`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747), [`110f14f`](https://github.com/pkishorez/monorepo/commit/110f14f798dde8057ee65e101325128102968291), [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f)]:
  - @kestack/kabuki@0.0.4

## 0.0.4

### Patch Changes

- Updated dependencies []:
  - @kestack/kabuki@0.0.3

## 0.0.3

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - - New `replica` door: Kabuki-native sync into `@tanstack/db` Collections, by Windows, with Caught Up and Never Synced per scope.
  - Breaking: every table declares a mode, `persistent` or `disposable`; setup refuses a persistent table's breaking change.
  - Breaking: plain `Schema.Number` is refused; `expectTableSnapshot` is `expectTableShippable`.
  - Breaking: `retired` is gone from `Store.idb`; `store.prune` and `IDB.prune` keep only what is named.
  - The `studio-rpc` door is gone.
- Updated dependencies [[`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1)]:
  - @kestack/kabuki@0.0.3

## 0.0.2

## 0.0.1

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Breaking: Sync adapters are named like Table adapters. `Sync.idb()` (`./sync/idb`) and `Sync.memory()` (`./sync/memory`) replace `browser()` and `memory()`, and `./sync/platform/browser` is gone. `createStdSync({ platform })` is now `createStdSync({ store })`, and Partitions are now Windows (`sync: { windows }`). An ESchema keeps `_v` on the wire, so an older or unversioned value sent over RPC is refused instead of migrated; stored values still migrate when read. Needs Effect `^4.0.0`; the optional `react` peer accepts any React 19.

  New: `sharedBroadcaster(name)` lets every tab hear a write made in another; `inOrder()` sends each key's writes in the order they were made; disposing a Sync waits up to five seconds for writes on their way; `newToOld` shows the newest page first after a reload. A batch refused before submission reports its other ops as `not-evaluated` rather than `passed`.
