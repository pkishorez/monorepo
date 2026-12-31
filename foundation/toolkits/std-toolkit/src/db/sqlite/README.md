# @kestack/std-toolkit/sqlite

SQLite adapter that realizes a StdTable over a driver for Node, Bun, better-sqlite3, Cloudflare D1, Durable Objects, or a browser's OPFS.

## Big picture

One adapter, several runtimes. `SQLite.setup` takes a table's migrations, a `SQLiteDriver` and a required `mode`, and prepares the physical table: it makes it when it is missing, moves an older version of it up, adds missing index columns and indexes, reindexes the rows that need it, and records the snapshot, which the table keeps in its own rows ([ADR 0020](../../../docs/adr/0020-the-snapshot-lives-in-the-table.md), [ADR 0021](../../../docs/adr/0021-tables-reindex-themselves-and-have-versions.md)). A `persistent` table refuses a breaking change with `SetupRefused` and is never wiped. A `disposable` one is dropped and made again. A persistent table never becomes disposable. `SQLite.layer` reads and writes and never changes the schema. Run setup where no request pays for it: on D1, at deploy, with `D1.setup` in [`@kestack/std-toolkit/alchemy`](../../../README.md#kestackstd-toolkitalchemy); on Node, Bun or a browser's OPFS, as the program starts; in a Durable Object, in the constructor, inside `ctx.blockConcurrencyWhile`. Each driver entrypoint is a separate subpath so its platform dependency is only loaded where it is used. In a browser, a pool keeps SQLite files in OPFS, shared by every tab of the origin: one tab leads and runs the worker, and the others ask it. On iOS, a cross-origin frame's IndexedDB and localStorage are wiped at every app launch, while OPFS stays; that is why the pool exists. Divergences from the DynamoDB topology, read-consistency, and transaction rules are in [CONTEXT.md](CONTEXT.md); shared vocabulary is in [db/CONTEXT.md](../CONTEXT.md).

## Install

See the [top README](../../../README.md). Install the driver's own dependency where needed (`better-sqlite3` for that driver; Node's `node:sqlite` and Bun's `bun:sqlite` are built in). The OPFS pool needs the optional peer `@sqlite.org/sqlite-wasm` `3.55.0-build1`, for SQLite's wasm build and its `opfs-sahpool` file system.

## Exports

### `@kestack/std-toolkit/sqlite`

| Export            | What it does                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------- |
| `SQLite.setup`    | Makes the table or brings it up to date, from its migrations, under a mode.                   |
| `SQLite.layer`    | Runs a StdTable on a table that is set up. `tableName` names the table in the database.       |
| `SetupRefused`    | Error raised when setup would lose data or cannot go on, with a `reason`; nothing is changed. |
| `MigrationFailed` | Error raised when rows could not be moved to a new version; the old one is still live.        |

### `@kestack/std-toolkit/sqlite/node`

| Export                | What it does                                                                 |
| --------------------- | ---------------------------------------------------------------------------- |
| `NodeSQLite.database` | Driver over `node:sqlite`; opens `path` or wraps an existing `DatabaseSync`. |

### `@kestack/std-toolkit/sqlite/bun`

| Export               | What it does                                    |
| -------------------- | ----------------------------------------------- |
| `BunSQLite.database` | Driver over a `bun:sqlite` `Database` instance. |

### `@kestack/std-toolkit/sqlite/better-sqlite3`

| Export                   | What it does                                                              |
| ------------------------ | ------------------------------------------------------------------------- |
| `BetterSQLite3.database` | Driver over `better-sqlite3`; opens `path` or wraps an existing database. |

### `@kestack/std-toolkit/sqlite/d1`

| Export              | What it does                                                                      |
| ------------------- | --------------------------------------------------------------------------------- |
| `D1SQLite.database` | Driver over a Cloudflare Worker's D1 binding; guarded writes run as one D1 batch. |

### `@kestack/std-toolkit/sqlite/durable-object`

| Export                         | What it does                                      |
| ------------------------------ | ------------------------------------------------- |
| `DurableObjectSQLite.database` | Driver over a Durable Object's `storage.sql` API. |

### `@kestack/std-toolkit/sqlite/opfs`

| Export                 | What it does                                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `OpfsSQLite.pool`      | A pool of SQLite files in OPFS, shared by every tab of the origin; gives a driver per file, the file names, sizes and delete.    |
| `OpfsSQLite.databases` | Lists every database an app keeps, one level at a time, as `IDB.databases` does.                                                 |
| `OpfsSQLite.each`      | A group of the list with one copy per id, kept or deleted by `keep(ids)`.                                                        |
| `OpfsSQLite.under`     | The Layer of the list's Service: every name under a root is a file of the pool; `tidy` deletes the files the list does not name. |

### `@kestack/std-toolkit/sqlite/opfs/worker`

The pool's worker module. It exports nothing: bundle it as a worker, such as Vite's `?worker&inline`, and hand it to `OpfsSQLite.pool`. The Worker's `name` is the pool's name.

### `@kestack/std-toolkit/sqlite/opfs/testing`

| Export       | What it does                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `testOrigin` | One origin's pages for tests in Node: each `open()` is a page with its pool, on SQLite's wasm build, with locks and a channel. |

## Usage

### Run a program on SQLite in Node

The same tests run on Memory and SQLite, in [memory-conformance.test.ts](../memory/__tests__/memory-conformance.test.ts) and [sqlite-conformance.test.ts](__tests__/sqlite-conformance.test.ts).

```ts
import { Effect } from 'effect';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { StdTable } from '@kestack/std-toolkit/table';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import { NodeSQLite } from '@kestack/std-toolkit/sqlite/node';

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });

const database = NodeSQLite.database({ path: ':memory:' });
const at = { database, tableName: 'board' };

const program = Effect.gen(function* () {
  yield* SQLite.setup(Migrations.make(board), { ...at, mode: 'persistent' });
  return yield* saveAndRead.pipe(
    Effect.provide(SQLite.layer(board, at)),
    Effect.ensuring(Effect.sync(() => database.close?.())),
  );
});
```

- One driver can serve several StdTables; each has a `tableName` of its own.
- An unchanged snapshot writes nothing; the physical table is still checked.
- Drivers that open a file themselves expose `close`; drivers wrapping a caller-owned database do not close it.

### Run on Cloudflare D1

```ts
import { Effect } from 'effect';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import { D1SQLite } from '@kestack/std-toolkit/sqlite/d1';

// Inside the Worker, where env.DB is a D1 database binding.
const database = D1SQLite.database({ database: env.DB });

// The table already exists: `D1.setup` from @kestack/std-toolkit/alchemy ran at
// deploy, gave its name to the Worker, and the Worker never runs setup.
const people = SQLite.layer(peopleTable, { database, tableName: env.TABLE });
await Effect.runPromise(program.pipe(Effect.provide(people)));
```

- Use the binding directly so reads target the primary and honor the adapter's read-consistency contract.
- Each guarded statement adds a SQL assertion inside the D1 batch, so a failed condition rolls back the batch before commit.
- Blob values return as `Uint8Array`; native `bigint` parameters are rejected because D1 does not support them.
- The D1 conformance tests run on Miniflare: `pnpm exec vitest run src/db/sqlite/__tests__/d1.test.ts`. They start a local server and need no Cloudflare credentials.

### Run SQLite in a browser on OPFS

An app keeps its tables in a pool of SQLite files in OPFS. The worker is bundled into the app; Vite inlines it with `?worker&inline`. Each file is one database, set up as the app starts. Lifted from [opfs.test.ts](__tests__/opfs.test.ts).

```ts
import { Effect } from 'effect';
import SQLiteWorker from '@kestack/std-toolkit/sqlite/opfs/worker?worker&inline';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { OpfsSQLite } from '@kestack/std-toolkit/sqlite/opfs';
import { testOrigin } from '@kestack/std-toolkit/sqlite/opfs/testing';
import { SQLite } from '@kestack/std-toolkit/sqlite';

const pool = OpfsSQLite.pool({
  name: 'my-app',
  worker: (options) => new SQLiteWorker(options),
});

const at = { database: pool.driver('my-app:device'), tableName: 'device' };
await Effect.runPromise(
  SQLite.setup(Migrations.make(deviceTable), { ...at, mode: 'disposable' }),
);
const device = SQLite.layer(deviceTable, at);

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
