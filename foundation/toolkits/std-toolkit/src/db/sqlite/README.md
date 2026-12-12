# @kestack/std-toolkit/db/sqlite

SQLite adapter that realizes a StdTable over a driver for Node, Bun, better-sqlite3, Cloudflare D1, Durable Objects, or a browser's OPFS.

## Big picture

One adapter, several runtimes. `SQLite.bind` takes a StdTable, a `SQLiteDriver`, and a required `mode`, and returns a binding. Its `layer` reads and writes and never changes the schema. Its `setup` prepares the physical table under that `mode`. It first compares the table's snapshot with the one the table keeps in its own rows, as three internal entities ([ADR 0020](../../../docs/adr/0020-the-snapshot-lives-in-the-table.md)). A `persistent` table refuses a breaking change with `SetupRefused` and is never wiped. A `disposable` table is dropped and recreated on any change its rows cannot take, including one that needs a backfill, since SQLite has no backfill. A persistent table never becomes disposable. Then setup creates the table if missing, adds missing index columns and indexes, and records the new snapshot. A table kept under the `_std_contract` table of earlier releases is migrated on its next setup. Run it where no request pays for it: on D1, `D1.table` in [`@kestack/std-toolkit/alchemy`](../../../README.md#std-toolkitalchemy) calls it at deploy; on Node or Bun, at process start; in a Durable Object, in the constructor, inside `ctx.blockConcurrencyWhile`. Where no such moment exists, as in a browser, `setup: 'onFirstUse'` makes the layer run it once, before the first read or write, and again after a failure. Each driver entrypoint is a separate subpath so its platform dependency is only loaded where it is used. In a browser, a pool keeps SQLite files in OPFS, shared by every tab of the origin: one tab leads and runs the worker, and the others ask it. On iOS, a cross-origin frame's IndexedDB and localStorage are wiped at every app launch, while OPFS stays; that is why the pool exists. Divergences from the DynamoDB topology, read-consistency, and transaction rules are in [CONTEXT.md](CONTEXT.md); shared vocabulary is in [db/CONTEXT.md](../CONTEXT.md).

## Install

See the [top README](../../../README.md). Install the driver's own dependency where needed (`better-sqlite3` for that driver; Node's `node:sqlite` and Bun's `bun:sqlite` are built in). The OPFS pool needs the optional peer `@sqlite.org/sqlite-wasm` `^3.54.1-build1`, for SQLite's wasm build and its `opfs-sahpool` file system.

## Exports

### `@kestack/std-toolkit/db/sqlite`

| Export                     | What it does                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `SQLite.bind`              | Binds a StdTable to a table on a driver; returns `tableName`, `layer`, and `setup`, which checks the stored snapshot. |
| `SQLite.setUpFromSnapshot` | Runs setup from a serialized table snapshot, for a deploy target that carries the snapshot instead.                   |
| `SetupRefused`             | Error raised when setup refuses a persistent table: a breaking change, a mode change, or a snapshot it cannot read.   |

### `@kestack/std-toolkit/db/sqlite/node`

| Export           | What it does                                                                 |
| ---------------- | ---------------------------------------------------------------------------- |
| `makeNodeSQLite` | Driver over `node:sqlite`; opens `path` or wraps an existing `DatabaseSync`. |

### `@kestack/std-toolkit/db/sqlite/bun`

| Export          | What it does                                    |
| --------------- | ----------------------------------------------- |
| `makeBunSQLite` | Driver over a `bun:sqlite` `Database` instance. |

### `@kestack/std-toolkit/db/sqlite/better-sqlite3`

| Export              | What it does                                                              |
| ------------------- | ------------------------------------------------------------------------- |
| `makeBetterSQLite3` | Driver over `better-sqlite3`; opens `path` or wraps an existing database. |

### `@kestack/std-toolkit/db/sqlite/d1`

| Export         | What it does                                                                      |
| -------------- | --------------------------------------------------------------------------------- |
| `makeD1SQLite` | Driver over a Cloudflare Worker's D1 binding; guarded writes run as one D1 batch. |

### `@kestack/std-toolkit/db/sqlite/durable-object`

| Export                    | What it does                                      |
| ------------------------- | ------------------------------------------------- |
| `makeDurableObjectSQLite` | Driver over a Durable Object's `storage.sql` API. |

### `@kestack/std-toolkit/db/sqlite/opfs`

| Export                 | What it does                                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `OpfsSQLite.pool`      | A pool of SQLite files in OPFS, shared by every tab of the origin; gives a driver per file, the file names, sizes and delete.    |
| `OpfsSQLite.databases` | Lists every database an app keeps, one level at a time, as `IDB.databases` does.                                                 |
| `OpfsSQLite.each`      | A group of the list with one copy per id, kept or deleted by `keep(ids)`.                                                        |
| `OpfsSQLite.under`     | The Layer of the list's Service: every name under a root is a file of the pool; `tidy` deletes the files the list does not name. |

### `@kestack/std-toolkit/db/sqlite/opfs/worker`

The pool's worker module. It exports nothing: bundle it as a worker, such as Vite's `?worker&inline`, and hand it to `OpfsSQLite.pool`. The Worker's `name` is the pool's name.

### `@kestack/std-toolkit/db/sqlite/opfs/testing`

| Export       | What it does                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `testOrigin` | One origin's pages for tests in Node: each `open()` is a page with its pool, on SQLite's wasm build, with locks and a channel. |

## Usage

### Run a program on SQLite in Node

The same program on Memory and SQLite is compared in [the-same-code-runs-on-memory-and-sqlite.test.ts](../__tests__/promises/adapters/the-same-code-runs-on-memory-and-sqlite.test.ts).

```ts
import { Effect } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });

const database = makeNodeSQLite({ path: ':memory:' });
const sqlite = SQLite.bind(board, { database, mode: 'persistent' });

const program = Effect.gen(function* () {
  yield* sqlite.setup;
  return yield* saveAndRead.pipe(
    Effect.provide(sqlite.layer),
    Effect.ensuring(Effect.sync(() => database.close?.())),
  );
});
```

- One driver can serve several StdTables; `tableName` defaults to the logical name, and `_std_contract` is reserved.
- An unchanged snapshot writes nothing; the physical table is still checked.
- Drivers that open a file themselves expose `close`; drivers wrapping a caller-owned database do not close it.

### Run on Cloudflare D1

```ts
import { Effect } from 'effect';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeD1SQLite } from '@kestack/std-toolkit/db/sqlite/d1';

// Inside the Worker, where env.DB is a D1 database binding.
const database = makeD1SQLite({ database: env.DB });
const peopleD1 = SQLite.bind(people, { database, mode: 'persistent' });

// The table already exists: `D1.table` from @kestack/std-toolkit/alchemy set it up at deploy,
// so the Worker never runs setup.
await Effect.runPromise(program.pipe(Effect.provide(peopleD1.layer)));
```

- Use the binding directly so reads target the primary and honor the adapter's read-consistency contract.
- Each guarded statement adds a SQL assertion inside the D1 batch, so a failed condition rolls back the batch before commit.
- Blob values return as `Uint8Array`; native `bigint` parameters are rejected because D1 does not support them.
- The D1 conformance tests run on Miniflare: `pnpm exec vitest run src/db/sqlite/__tests__/d1.test.ts`. They start a local server and need no Cloudflare credentials.

### Run SQLite in a browser on OPFS

An app keeps its tables in a pool of SQLite files in OPFS. The worker is bundled into the app; Vite inlines it with `?worker&inline`. Each file is one database, set up on first use. Lifted from `@kestack/connect-plugin`'s store and [opfs.test.ts](__tests__/opfs.test.ts).

```ts
import { Effect } from 'effect';
import SQLiteWorker from '@kestack/std-toolkit/db/sqlite/opfs/worker?worker&inline';
import { OpfsSQLite } from '@kestack/std-toolkit/db/sqlite/opfs';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';

const pool = OpfsSQLite.pool({
  name: 'my-app',
  worker: (options) => new SQLiteWorker(options),
});

const device = SQLite.bind(deviceTable, {
  database: pool.driver('my-app:device'),
  mode: 'disposable',
  setup: 'onFirstUse',
}).layer;

// In tests, in Node: two pages of one origin share one pool.
const pages = testOrigin();
const first = pages.open();
const second = pages.open();
await Effect.runPromise(
  second.pool.driver('a').run('CREATE TABLE things (id TEXT)'),
);
first.close(); // the second page now leads
```

- Every tab asks for the Web Lock `std-toolkit/sqlite/<name>`. The tab that holds it is the Leader: it starts the worker, which holds the files in OPFS under `.sqlite-<name>`.
- Other tabs send each ask over a BroadcastChannel and the Leader answers. When a new Leader starts, every tab sends again what is still unanswered.
- A transaction is one ask, so it never spans two Leaders. A write asked twice fails on its `expectedChanges` instead of writing twice.
- The pool uses SQLite's `opfs-sahpool` file system: it needs no COOP or COEP headers. Measured on an iPhone: 1000 writes in one transaction take about 20ms, a write on its own about 0.3ms, and a read about 0.02ms.
- A browser without Workers, Web Locks, BroadcastChannel or OPFS cannot run the pool; check first and keep the data in memory there.
- `OpfsSQLite.under(Databases, root, { pool, tidy })` keeps a tree of files as `IDB.under` keeps databases.
