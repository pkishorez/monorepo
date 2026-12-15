# @kestack/std-toolkit/replica

Local copies of the Backend on the device, kept fresh, and read by Kabuki Actors through TanStack DB live queries.

## Big picture

A Replica is one domain's local copy of the Backend: `Replica.make` gives its name, its Key, its Gate, its GC Time, and its Collections, each with how it syncs. A Replica is a Capability: an Actor that reads it writes `requires: [Pocket]`, and `Replicas.layer` binds it to a Store for as long as the app's Layer lives. Each Key gets its own Instance, a database of its own in the Store and one plain `@tanstack/db` Collection per Collection; `Pocket.at(key)` gives them.

An Actor reads a Replica through its `data`. `Replica.read` is a named TanStack DB live query: its `result` is the Shape's half of a `data` entry and its `follow` the Build's, and each change sets a `QueryResult`. The Collections load on demand: a query's `where` opens the whole Collection, or one Window per value of its `by` field, and only those rows are read from the Store. A Window's Strategy fetches while a query has it open and the Gate is open, in one tab at a time. `Replica.mutation` writes: Optimistic Changes at once, the Backend, then what it kept, put into the Store and shown before the changes go.

The Store is the truth on the device. Every write to an Instance's database is heard in every tab through the StdTable's Broadcaster, and a Web Lock per scope says which tab fetches it. Entities travel and are stored in encoded form, and show in Collections at their latest version, their meta under `_meta`.

Vocabulary is in [CONTEXT.md](CONTEXT.md), the rules for cursors, the Settle Window, offline use and sign-out in the [Replica guide](../../docs/replica-guide.md), how it works within in [Inside Replica](../../docs/inside-replica.md), decisions in [docs/adr/](docs/adr/), and Kabuki's `data` in [data.md](../../../../kabuki/docs/data.md).

## Install

See the [top README](../../README.md). This subpath needs the optional peers `@kestack/kabuki` and `@tanstack/db`.

## Exports

### `@kestack/std-toolkit/replica`

| Export             | What it does                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Replica.make`     | Says what a Replica is: its name, its Key Schema if it has one, its Gate, its GC Time, and its Collections; the Replica it gives is a Capability with `at`. |
| `Replica.read`     | Makes a named, shared TanStack DB live query over Replicas, read through an Actor's `data` as a `QueryResult` of its rows.                                  |
| `Replica.mutation` | Makes a write over Replicas: an Effect that makes Optimistic Changes, runs the Backend, and keeps the Entities it answers.                                  |
| `Replicas.layer`   | Binds a group of Replicas to a Store, given or taken from the app's Layer, as a Layer that needs what their Gates and Strategies need.                      |
| `oldToNew`         | A Strategy that reads from the oldest change forward, by pulling, by subscription, or both, with an optional Settle Window.                                 |
| `newToOld`         | A Strategy that reads the newest page first on every open, fills in older pages, and keeps the top fresh.                                                   |
| `wholeList`        | A Strategy for a Backend that answers with the whole list each time: it writes the rows that changed, and the rows gone from the list as deleted.           |
| `Store`            | The Capability where Instances are kept: `list` them, `remove` one, closing it in every tab first, or `prune` all but those it keeps.                       |
| `ReplicaError`     | What a Replica's Effects fail with: a Store that failed, a Replica not bound, a Mutation whose changes or answer could not be kept.                         |
| `ReplicaFailure`   | The Schema of a Read's `Failure` error: a Strategy it waits on is failing, the Store could not read, or an Instance it read closed, and why.                |
| `OnOutdated`       | What the app does when a Strategy or a Mutation's answer meets an Entity newer than it knows; given to `Replicas.layer`.                                    |
| `RetryAfter`       | How long a Strategy that failed waits before its first try again, 1 second unless given to `Replicas.layer`; each failure after doubles it.                 |

### `@kestack/std-toolkit/replica/idb`

| Export          | What it does                                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `IdbStore.make` | The Store in IndexedDB, shared by the browser's tabs: one database per Instance, named under `name`, `replica` unless given. |

### `@kestack/std-toolkit/replica/sqlite`

| Export             | What it does                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `SqliteStore.make` | The Store in a pool of SQLite files, shared by the browser's tabs: one file per Instance, named under `name`, `replica` unless given. |

### `@kestack/std-toolkit/replica/memory`

| Export             | What it does                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| `MemoryStore.make` | The Store in memory; every app given the same Layer shares it as tabs do, for tests and stories. |

## Usage

### Define a Replica, read a Window of it, and write to it

A Pocket holds an account's wallets and entries. Its wallets sync whole; its entries one Window per wallet, fetched only while an Actor reads that wallet. Lifted from [the tests](__tests__/fixtures.ts).

```ts
const Pocket = Replica.make('pocket', {
  key: Schema.String,
  gate: ({ key }) => signedIn(key),
  gcTime: '8 seconds',
  collections: {
    wallets: {
      schema: Wallet,
      sync: oldToNew({ fetch: api.wallets, pollEvery: '2 seconds' }),
    },
    entries: {
      schema: Entry,
      by: 'walletId',
      sync: (walletId: string) =>
        oldToNew({ fetch: api.entries(walletId), pollEvery: '2 seconds' }),
    },
  },
});

const WalletEntries = Replica.read('WalletEntries', {
  uses: [Pocket],
  args: Schema.Struct({ account: Schema.String, walletId: Schema.String }),
  query:
    ({ account, walletId }) =>
    (q) =>
      q
        .from({ e: Pocket.at(account).entries })
        .where(({ e }) => eq(e.walletId, walletId))
        .orderBy(({ e }) => e.date, 'desc'),
});

const Transfer = Replica.mutation('Transfer', {
  uses: [Pocket],
  optimistic: ({ account, wallet, amount }: TransferArgs) =>
    Pocket.at(account).wallets.update(wallet, (draft) => {
      draft.balance -= amount;
    }),
  run: (args) => api.transfer(args), // the Entities it kept, in encoded form
});

const Page = Actor.define('Page', {
  requires: [Pocket],
  model: { account: Schema.String, walletId: Schema.String },
  data: { entries: WalletEntries.result },
});
const PageLive = Page.build({
  init: () => ({ model: { account: 'a', walletId: 'w1' } }),
  data: {
    entries: WalletEntries.follow(({ model }) => ({
      account: model.account,
      walletId: model.walletId,
    })),
  },
});

// The app's Layer: import { IdbStore } from '@kestack/std-toolkit/replica/idb'
const layer = Replicas.layer([Pocket], IdbStore.make({ name: 'wallet' })).pipe(
  Layer.provide(ApiLive),
);
```

- `data.entries` is `Pending` while it has no rows and a scope it opened has never synced here; `Success` with the rows in the query's order, `stale` until each scope answered since this tab opened it, and `fetching` while such a scope is fetched, so not while the Gate is closed; `Failure` with the rows while a Strategy fails or the Store could not read a scope, which the next read of it clears. Draw a skeleton only for `Pending`.
- An `eq` on `by` opens one Window, an `inArray` one per value; any other `where` opens the whole Collection, which a Collection with `by` reads from the Store but never fetches. Once no Read opens a scope, after the GC Time, its rows leave the Collection, not the Store.
- Rows are saved in the Snapshot by the Read's `row` Schema, `Schema.Unknown` unless given: they must then be JSON-safe. A row carries TanStack DB's `$` fields beside its value and `_meta`.
- `yield* Transfer(args)` from a Command or Worker; it fails with the run's error or a `ReplicaError`, and rolls back either way. Its answer is kept in the Instance whose Collection shows a row of the same id, else the first it changed holding that kind; `into` names others. Every Instance it writes stays open until it ends. An Entity answered twice is kept once, the newer; one newer than the app knows is left out, and `OnOutdated` runs.
- `query`, `optimistic` and `into` may read only the Replicas `uses` names. Another one fails, plainly and at run time, naming the Replica: the Read with a `Failure`, the Mutation with a `ReplicaError`. Only a missing one in an Actor's `requires` fails to compile.
- The Window's value reaches `sync` untyped unless annotated; an annotation that does not match the `by` field's type does not compile.
- What the Gate, the Strategies and `OnOutdated` need is given to `Replicas.layer`, not beside it: they run with what its Layer was built with.

### Two tabs, and the Store

Each tab binds its own Replicas to the same Store. One tab holds a scope's lock and fetches it; the other waits, shows what the first stores, and takes over when the first lets the scope go.

```ts
const shared = MemoryStore.make(); // tests: two runtimes share one Store, as tabs share IndexedDB

const program = Effect.gen(function* () {
  const a = yield* Runtime.scoped(tabA.PageLive, {
    layer: Replicas.layer([tabA.Pocket], shared),
  });
  const b = yield* Runtime.scoped(tabB.PageLive, {
    layer: Replicas.layer([tabB.Pocket], shared),
  });

  // Keep only these Instances; remove the rest, closing any open first.
  const store = yield* Store;
  yield* store.prune([[Pocket, [account]], [Device]]);
});
```

- A Replica bound again while its last binding lives, as a remount builds the app before the last one is gone, uses the newest; the one before it comes back once the newest goes. Groups of Replicas may use different Stores.
- `remove` and `prune` close an Instance a Read still reads: the Read shows a `Failure` with no rows, and the next one of those args, as after signing in again, reads anew.
- `IdbStore.make` names each database `<name>/<replica>·<key>`; `list`, `remove` and `prune` read and delete only those under its name. Placed at a level of `IDB.databases`, as `IdbStore.make({ name: account.nameOf('replica') })`, its databases are that name's family: `keep` keeps them with the level's id and deletes them with it.
- `SqliteStore.make({ pool, name })` keeps the same Instances in a pool of SQLite files from `OpfsSQLite.pool` ([db/sqlite](../db/sqlite/README.md)), each file named `<name>/<replica>·<key>`, and is shared by tabs as `IdbStore` is. Use it where IndexedDB does not last: on iOS, a cross-origin frame's IndexedDB is wiped at every app launch, and OPFS is not. Each table is set up on first use, so an Instance opens at once.
- A tab that comes back into view reads its open scopes from the Store again, in case it missed a broadcast. A row that left a scope, moved to a Window not open here or gone from the Store, leaves the Collection; a deleted one never comes back older.
