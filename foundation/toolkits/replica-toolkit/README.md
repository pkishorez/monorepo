# @kestack/replica-toolkit

A copy of backend data in the browser for Kabuki apps: collections and singles on TanStack DB, kept in OPFS, IndexedDB or memory, read as Kabuki data and changed by optimistic mutations

## Big picture

A Kabuki app reads data that lives on a backend: a list of tasks, a
profile, a billing summary. This package keeps a copy of it in the browser,
so a screen shows the saved copy at once and a sync brings it up to date.
A **Collection** holds many rows; a **Single** holds one value per key.
Both are TanStack DB collections underneath, so they share storage, Groups,
queries, joins, mutations, multi-tab sync and cleanup.

Every read is a ready Kabuki `data` entry, every action a Kabuki `Command`,
and every mutation's `args` a Kabuki Message case: the main door already
speaks [`@kestack/kabuki`](../../kabuki). Storage is chosen once at boot
(OPFS, IndexedDB or memory), so real, fake and test modes run the same
definitions. The local copy is a disposable cache: a changed Schema starts an
empty copy and syncs again. Any backend works; `@kestack/std-toolkit` entities plug in
through the `std-toolkit` door.

The words are in [CONTEXT.md](CONTEXT.md). The whole design, with every
option, is in [usage.md](usage.md). How tables, sync and sources work is in
[docs/tables.md](docs/tables.md), and how storage keeps tables and shares
them between tabs in [docs/storage.md](docs/storage.md). Decisions are in
[docs/adr/](docs/adr/).

## Install

```sh
pnpm add @kestack/replica-toolkit
```

- `effect`: every definition is an Effect Service with a Layer.
- `@kestack/kabuki`: reads are Kabuki `data` entries and actions Kabuki Commands.
- `@tanstack/db`: Collections and Singles are TanStack DB collections, queried with its live queries.
- `@kestack/std-toolkit` (optional): the `opfs` door takes its OPFS SQLite pool, and the `std-toolkit` door reads its ESchemas.
- `@sqlite.org/sqlite-wasm` (optional): the SQLite the `opfs` door runs.

## Exports

### `@kestack/replica-toolkit`

| Export                 | What it does                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| `Replica.root`         | Makes the root Group, the top of the ownership tree.                                            |
| `Replica.collection`   | Defines a Collection: many rows, its sync, partitions and gate, as a Service with a Layer.      |
| `Replica.single`       | Defines a Single: one value per key, fetched or synced, with `staleTime` and `.data` / `.read`. |
| `Replica.query`        | Defines a named live query over Collections and Singles, read with `.data` / `.read`.           |
| `Replica.preference`   | Defines one value a person chose on this device, with its default, read with `.data` / `.read`. |
| `Replica.mutation`     | Defines a mutation: optimistic writes, the backend call, and the confirmed rows.                |
| `Replica.outbox`       | Keeps the changes of mutations with a `queue` on disk, and sends them when it can.              |
| `Replica.transactions` | Lists the transactions that are not done of several mutations as one typed read.                |
| `Replica.value`        | Strips the `$` fields (`$sync`, `$account`, …) from a row.                                      |
| `Replica.requires`     | Lists, once each, the Services the given definitions need, for an Actor's `requires`.           |
| `Sync.oldToNew`        | Syncs a partition from its oldest row forward, then polls or subscribes.                        |
| `Sync.newToOld`        | Syncs the newest page first, keeps the top fresh, and pages back on `loadOlder`.                |
| `Sync.snapshot`        | Reads the whole list, by `fetch`, `subscribe` or both, and writes only what changed.            |
| `RetryAfter`           | How long a sync waits before its first retry, 1 second unless the app's Layer says.             |
| `Partition.by`         | Declares a slice of a Collection by fields, with its own sync and a native index.               |
| `Partition.all`        | Declares the sync used when a query pins no partition's fields.                                 |
| `ReplicaStorage`       | The storage Service every definition reads, given by an `opfs`, `idb` or `memory` Layer.        |
| `ReplicaStorageError`  | What storage fails with: a database that would not open, read, write or delete.                 |
| `ReplicaResult.schema` | The Schema of a read's result for a row Schema, for Kabuki `data`.                              |
| `ReplicaResult.of`     | Builds a read's result from a value and its sync status.                                        |
| `ReplicaSyncError`     | The error a read holds when its sync failed.                                                    |
| `ReplicaPlanError`     | Fails a query whose `where` no partition covers, unless it reads `.cachedOnly()`.               |
| `Inspection`           | The Schema of what a Group's `inspect` shows: storage, branches and open partitions.            |

### `@kestack/replica-toolkit/opfs`

| Export              | What it does                                                                      |
| ------------------- | --------------------------------------------------------------------------------- |
| `ReplicaOpfs.layer` | Storage in one OPFS SQLite file per prefix, in a pool from std-toolkit; iOS-safe. |

### `@kestack/replica-toolkit/idb`

| Export             | What it does                                  |
| ------------------ | --------------------------------------------- |
| `ReplicaIdb.layer` | Storage in IndexedDB, one database per table. |

### `@kestack/replica-toolkit/memory`

| Export                 | What it does                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `ReplicaMemory.layer`  | Storage in memory, new and empty each time the Layer is built; for tests, stories. |
| `ReplicaMemory.shared` | One memory store that every Layer it makes shares, so runtimes act as tabs.        |

### `@kestack/replica-toolkit/rpc`

| Export                | What it does                                             |
| --------------------- | -------------------------------------------------------- |
| `ReplicaRpc.group`    | Adds storage operations to an Effect RPC group.          |
| `ReplicaRpc.handlers` | Serves a host-selected Storage Layer for one connection. |
| `ReplicaRpc.layer`    | Supplies storage through an existing RPC client.         |

See [storage over RPC](docs/storage.md#storage-over-rpc).

### `@kestack/replica-toolkit/std-toolkit`

| Export      | What it does                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------- |
| `stdEntity` | Gives `Replica.collection` the `schema`, `id`, `version` (`_u`) and `deleted` (`_d`) of an EntityESchema. |
| `stdSingle` | Gives `Replica.single` the `schema` and `version` (`_u`) of an ESchema kept as a SingleEntity.            |
| `stdRow`    | Turns a std-toolkit envelope `{ value, meta }` into the row a sync strategy or `fetch` returns.           |

## Usage

### Keep a list fresh, page by page

A Collection under a Group, synced oldest to newest. The first reader loads
the saved rows, then catches up and polls. Lifted from
[sync.test.ts](src/replica/tables/tests/sync.test.ts).

```ts
import { Effect, Layer } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';

const AccountGroup = Replica.root().child('account');

const Tasks = Replica.collection('tasks', {
  group: AccountGroup,
  schema: Task,
  id: 'id',
  version: (row) => row.updatedAt,
  sync: ({ account }) =>
    Sync.oldToNew({
      fetch: ({ after }) => api.tasksAfter(account, after?.updatedAt),
      pollEvery: '10 seconds',
    }),
});

const layer = Tasks.layer.pipe(Layer.provideMerge(ReplicaMemory.layer()));
```

- `tasks.at({ account: 'x' })` is a TanStack DB collection; a live query
  over it mounts the partition and syncs it while the query lives.
- The cursor (the last row) is saved, so the next visit fetches only what
  is newer.
- A failed fetch keeps the cached rows and retries with backoff: after
  `RetryAfter`, then twice as long each time, up to 30 seconds.

### Keep std-toolkit entities

Spread `stdEntity` into a Collection, and turn each envelope the backend
sends into a row with `stdRow`. Lifted from
[std-toolkit.test.ts](src/std-toolkit/tests/std-toolkit.test.ts).

```ts
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { stdEntity, stdRow } from '@kestack/replica-toolkit/std-toolkit';

const Wallet = EntityESchema.make('Wallet', 'walletId', {
  name: Schema.String,
}).build();

const Wallets = Replica.collection('wallets', {
  group: AccountGroup,
  ...stdEntity(Wallet),
  sync: ({ account }) =>
    Sync.oldToNew({
      fetch: ({ after }) =>
        Effect.map(api.walletsAfter(account, after?._u), (page) =>
          page.map(stdRow),
        ),
    }),
});
```

- A row is the entity's value with `_u` and `_d` beside its fields, so
  `where`, partitions and `orderBy` read plain fields.
- Rows are ordered by `_u`; a row with `_d: true` is removed.
- On disk a row is the std-toolkit envelope, written by the ESchema, so an
  older version reads forward through its migrations.
- `stdRow` takes a decoded envelope, as an RPC that returns `Wallet.entity`
  gives it. An answer holding a version newer than the app knows fails there,
  whole: the saved rows stay, the read is a `Failure`, and it retries with
  backoff. Asking for the newest build is the app's job.

### Choose storage at boot

An app picks one storage Layer, with a prefix, and provides it under every
definition's Layer. Lifted from [usage.md](usage.md).

```ts
import SQLiteWorker from '@kestack/std-toolkit/sqlite/opfs/worker?worker&inline';
import { OpfsSQLite } from '@kestack/std-toolkit/sqlite/opfs';
import { ReplicaOpfs } from '@kestack/replica-toolkit/opfs';

const pool = OpfsSQLite.pool({
  name: 'connect',
  worker: (options) => new SQLiteWorker(options),
});

export const replicaLayer = Layer.mergeAll(Tasks.layer, Wallets.layer).pipe(
  Layer.provideMerge(ReplicaOpfs.layer({ prefix: 'connect', pool })),
  Layer.provide(AppApiLive),
);
```

- Two prefixes never see each other, so real and fake modes can share a
  browser.
- In `opfs` and `idb`, one tab syncs each partition, held by a Web Lock,
  and every tab sees its writes through a `BroadcastChannel`.
- `ReplicaIdb.layer({ prefix })` and `ReplicaMemory.layer()` take its place
  with no change to the definitions.
