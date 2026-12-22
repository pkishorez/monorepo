# @kestack/std-toolkit

Describe your app's data once, change its shape safely, and keep it in DynamoDB, SQLite, IndexedDB or memory

## Big picture

Applications that store many entity types in one table end up writing the same three things by hand: a schema that can still read last year's rows, a storage layer that is bolted to one database, and a check that a change does not break what is already saved. std-toolkit provides each as a separate subpath that shares one Entity model, so they compose without glue code.

`core` defines the Entity envelope and metadata every other subpath speaks. `eschema` gives versioned schemas that migrate on read. `db` defines a StdTable once, and the DynamoDB, SQLite, IndexedDB, and Memory adapters realize it without changing application code. `snapshot` captures the resulting storage contract as one document per table. Every physical table declares a mode: `persistent` data must survive every schema change, `disposable` data may be thrown away when a change is not safe. Every table keeps the snapshot its data was last set up under inside itself, as three internal entities, and one check compares the code's snapshot with it, then refuses a persistent table's breaking change or wipes a disposable one. It runs at deploy for D1 and DynamoDB, through `alchemy`, and at setup for SQLite files, Durable Objects and IndexedDB. Code that moves data from a layout an earlier release wrote lives in `src/db/migrations/`, one folder per release, and runs on the next setup or deploy. `@kestack/std-toolkit/snapshot/vitest` is the one test a persistent table needs: it fails unless the table's snapshot has no breaking change against the committed file and every stored version of every entity upgrades. Snapshot never runs at request time.

To keep a fresh copy of these entities in a browser, use [`@kestack/replica-toolkit`](../replica-toolkit): its `std-toolkit` door takes an EntityESchema as it is.

Each subpath owns its vocabulary in a `CONTEXT.md`: [core](src/core/CONTEXT.md), [eschema](src/eschema/CONTEXT.md), [snapshot](src/snapshot/CONTEXT.md), [db](src/db/CONTEXT.md). The [context map](CONTEXT-MAP.md) explains how they relate. Decisions live in [docs/adr/](docs/adr/) and [src/db/docs/adr/](src/db/docs/adr/). [The story](docs/story.md) follows one wallet through the package, and says what each folder is for. Longer reads: [Evolving schema](docs/evolving-schema.md) and its [lessons in code](docs/evolving-lessons.md). To change the package itself: [How a table checks itself](docs/how-a-table-checks-itself.md), [What each database needs](docs/databases.md), [Saving entities](docs/saving-entities.md) and [Describing shapes](docs/describing-shapes.md).

## Install

```sh
pnpm add @kestack/std-toolkit effect
```

Node 24 or later. Peer dependencies:

- `effect` (required): every subpath is built on Effect Services, Layers, and Schema.
- `@sqlite.org/sqlite-wasm` (optional): `@kestack/std-toolkit/db/sqlite/opfs` runs SQLite in a browser on OPFS.
- `alchemy`, `@alchemy.run/cloudflare` and `@alchemy.run/aws` (optional): only `@kestack/std-toolkit/alchemy` imports them, to deploy a table (D1 on Cloudflare, DynamoDB on AWS) and check its snapshot.

## Exports

### `@kestack/std-toolkit/core`

See [src/core/README.md](src/core/README.md).

### `@kestack/std-toolkit/eschema`

See [src/eschema/README.md](src/eschema/README.md).

### `@kestack/std-toolkit/eschema/testing`

See [src/eschema/README.md](src/eschema/README.md#kestackstd-toolkiteschematesting).

### `@kestack/std-toolkit/snapshot`

| Export                        | What it does                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `TableSnapshot.capture`       | Captures a table's contract as plain data: topology, entities, and every schema version. |
| `TableSnapshot.parse`         | Reads a stored document, migrating older formats forward and validating its references.  |
| `TableSnapshot.diff`          | Compares a previous and a current snapshot into classified semantic changes.             |
| `TableSnapshot.renderChanges` | Renders a list of changes as human-readable text, grouped by impact.                     |
| `TableSnapshot.changeLabel`   | Names one change in a line, such as `Task v1 edited`.                                    |
| `TableSnapshotESchema`        | The ESchema of the stored table snapshot document.                                       |
| `SnapshotIncompatible`        | Error raised when a new snapshot is not upgradable from the accepted one.                |

### `@kestack/std-toolkit/snapshot/vitest`

The one test a persistent table needs; a StdTable kept only in disposable tables needs none. It needs `vitest` as a peer.

```ts
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { it } from 'vitest';
import { App } from '../src/table.js';

it('keeps the table safe to ship', async () => {
  await expectTableShippable(App, './fixtures/table.snapshot.json');
});
```

The file holds the table snapshot: topology, entities, and every version of every schema the table reaches, compared as parsed data so formatting never fails the test. The test fails, listing every reason, when a stored version of any schema the table reaches does not upgrade or a migration changes a row's id or partition key, when the snapshot has a breaking change against the file, or when the file is out of date. `vitest -u` writes the file only for changes that keep stored rows readable. Nothing accepts a breaking change or a failing upgrade: undo the edit and add a new version, or move the data to a new physical table name. A committed file that cannot be read fails too, even under `-u`, since it is the baseline breaking changes are judged against. The test cannot be enforced, so it is the earliest check, not the only one: the check against the snapshot each table keeps refuses a breaking change too, at deploy or at setup, so a hand-edited or deleted file cannot ship one. For a Durable Object or IndexedDB table, which no deploy sees, it is the only check before the code is live.

| Export                 | What it does                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| `expectTableShippable` | Fails unless every stored version upgrades and the table snapshot has no breaking change. |

### `@kestack/std-toolkit/alchemy`

Deploys a StdTable with Alchemy. Each table resource takes a required `mode` and checks the code's snapshot against the one the table keeps, failing the deploy before the table is touched when the change is not safe. The baseline lives in the table, not in Alchemy state. Add `providers()` to the stack's providers, over Cloudflare's for `D1.table` and AWS's (`AWS.providers()`) for `DynamoDB.table`; a DynamoDB deploy without AWS's fails saying so. Under `alchemy dev`, `DynamoDB.table`'s check reads the emulator while Alchemy's table stays on real AWS, so it is not yet usable there.

| Export           | What it does                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DynamoDB.table` | Checks the table's snapshot, creates or updates the DynamoDB table, then records the snapshot; refuses any change that would replace or wipe it. |
| `D1.table`       | Runs SQLite setup in D1 at deploy, which checks the snapshot the table keeps.                                                                    |
| `providers`      | Every provider std-toolkit's resources need, to merge into a stack's `providers`.                                                                |

### `@kestack/std-toolkit/db`

| Export                               | What it does                                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `StdTable.define`                    | Starts a table definition from a logical name; chain `primary`, `lsi`, `gsi`, then `build`.         |
| `StdTable.make`                      | Makes the StdTable from a table definition and a record of every entity defined on it.              |
| `StdTable.scan`                      | Walks every app item in a table as raw stored items, skipping the internal snapshot entities.       |
| `StdTable.drift`                     | Checks whether a stored item's secondary-index keys differ from what its current entity derives.    |
| `StdTable.reindex`                   | Silently rewrites a drifted item to its current index keys without changing `_u` or firing notices. |
| `StdTable.dangerouslyRemoveAllItems` | Hard-deletes every non-internal item in a table after an explicit confirmation phrase.              |
| `StdTable.snapshot`                  | Returns the table's snapshot captured from code.                                                    |
| `StdTable.storedSnapshot`            | Reads the snapshot a table keeps, with its mode, or `null` before any setup; it writes nothing.     |
| `DatabaseError`                      | Tagged error every StdTable operation fails with, carrying a `reason` such as a failed condition.   |
| `StdTableService`                    | The Context key of a StdTable by its logical name: what its operations need and `bind` gives.       |
| `SnapshotUnreadable`                 | Error raised when the snapshot a table keeps does not read.                                         |

A table definition has only `entity` and `singleEntity`, which define entities with no operations. The made `StdTable` exposes `entities` (one entity surface per record key, with no reserved names), `meta` (topology, `entities`, `snapshot`, and `storedSnapshot` read-only surfaces), `transact`, and `subscribe`. Each keyed entity keeps direct reads and writes flat, transaction ops under `.tx`, destructive ops under `.danger`, and metadata under `.meta`; a single entity uses `set` instead of `put` and groups `.tx` and `.meta` ([ADR 0009](src/db/docs/adr/0009-define-make-bind.md), [ADR 0010](src/db/docs/adr/0010-namespaced-table-and-entity-surfaces.md)). Each adapter's `bind(stdTable, config)` returns a `layer` to use the table and a `setup` to deploy it. A keyed entity's `put` and `tx.put` store an Entity from another system as it is, keeping its `_u`, and skip it when the stored one is newer ([ADR 0008](src/db/docs/adr/0008-put-stores-another-systems-entity-as-it-is.md)). See [src/db/CONTEXT.md](src/db/CONTEXT.md).

### `@kestack/std-toolkit/db/dynamodb`

See [src/db/dynamodb/README.md](src/db/dynamodb/README.md).

### `@kestack/std-toolkit/db/idb`

See [src/db/idb/README.md](src/db/idb/README.md).

### `@kestack/std-toolkit/db/memory`

See [src/db/memory/README.md](src/db/memory/README.md).

### `@kestack/std-toolkit/db/rpc`

| Export                 | What it does                                         |
| ---------------------- | ---------------------------------------------------- |
| `StdTableRpc.group`    | Adds the StdTable operations to an Effect RPC group. |
| `StdTableRpc.handlers` | Serves the storage selected by the host.             |
| `StdTableRpc.prepared` | Selects one host-managed table and its binding.      |
| `StdTableRpc.bind`     | Binds a client's StdTable to an existing RPC client. |

See [serving and binding a table](src/db/rpc/README.md).

### `@kestack/std-toolkit/db/sqlite`

See [src/db/sqlite/README.md](src/db/sqlite/README.md). It also covers the driver entrypoints `./db/sqlite/node`, `./db/sqlite/bun`, `./db/sqlite/better-sqlite3`, `./db/sqlite/d1`, `./db/sqlite/durable-object`, and the browser pool `./db/sqlite/opfs`, `./db/sqlite/opfs/worker` and `./db/sqlite/opfs/testing`.

## Usage

### Define a schema and store it in a table

The table is bound to memory here; swapping `Memory.bind(board)` for a SQLite, IndexedDB, or DynamoDB binding changes nothing else.

```ts
import { Effect, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

// 1. The shape of a task; `taskId` identifies one.
const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
  status: Schema.Literals(['open', 'done']),
}).build();

// 2. A table, and Task defined on it: `boardId` fills the partition key.
const table = StdTable.define('board').primary('pk', 'sk').build();
const task = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks: task });

// 3. Save a task, then read every task of its board.
const program = Effect.gen(function* () {
  yield* board.entities.tasks.insert({
    boardId: 'work',
    taskId: 't1',
    title: 'Plan the week',
    status: 'open',
  });
  const page = yield* board.entities.tasks.query('primary', {
    pk: { boardId: 'work' },
    '>=': null,
  });
  return page.items.map((item) => item.value);
}).pipe(Effect.provide(Memory.bind(board).layer));
```

- `EntityESchema.make(...).build()` produces a schema that encodes with a `_v` stamp and decodes any past version to the latest shape.
- `table.entity(Task).primary({ pk: ['boardId'] })` maps key paths of the value to the table's key attributes; the sort key is always the id field. A key path may reach into nested objects and union branches (`owner.teamId`) and must end at a string or number.
- `StdTable.make(table, { tasks: task })` makes the StdTable; `board.entities.tasks` is the only way to reach the entity's operations.
- `Memory.bind(board).layer` satisfies the `StdTableService<'board'>` requirement of every `board.entities.tasks.*` call. Any other adapter's layer does the same.
- Every saved item carries `meta._u`, which sorts by when it changed. A copy on a device asks for what came after the newest one it has: see [Keep std-toolkit entities](../replica-toolkit/README.md#keep-std-toolkit-entities).

### Deploy a table and refuse a breaking change

An application deploys its table through `@kestack/std-toolkit/alchemy`. For a persistent table, every deploy compares the new snapshot with the one the table keeps, and fails before the table is touched if a stored version was edited or removed, or the key layout moved. Lifted from the former `apps/alchemy-console/alchemy.run.ts` (tag `alchemy-console-old`).

```ts
import { Stack, Stage } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import {
  D1,
  providers as stdToolkitProviders,
} from '@kestack/std-toolkit/alchemy';
// The made StdTable: its `meta.entities` are what the snapshot sees.
import { consoleTable } from './src/server/storage/table/index.ts';

export const Database = Cloudflare.D1.Database(
  'Database',
  Effect.gen(function* () {
    return { name: `alchemy-console-${yield* Stage}` };
  }),
);

export const Worker = Cloudflare.Website.Vite(
  'Worker',
  Effect.gen(function* () {
    const database = yield* Database;
    yield* D1.table('ConsoleTable', {
      table: consoleTable,
      database,
      mode: 'persistent',
    });
    return { env: { DB: Database } };
  }),
);

export default Stack(
  'AlchemyConsole',
  {
    // The D1 table runs on Cloudflare's providers, so they are given to it.
    providers: stdToolkitProviders().pipe(
      Layer.provideMerge(Cloudflare.providers()),
    ),
    state: Cloudflare.state(),
  },
  Worker,
);
```

- `D1.table` registers one resource whose provider runs SQLite setup in D1. Setup checks the snapshot the table keeps, which is the baseline, before creating the table or reconciling indexes, and refuses a persistent table's breaking change with nothing changed.
- A disposable D1 table is wiped at deploy on a change its rows cannot take. A persistent table never becomes disposable.
- `DynamoDB.table` is a check resource, Alchemy's own table, and a record resource that writes the snapshot once the table is changed; it never wipes or replaces the table.
- At runtime the application provides a binding's layer, `SQLite.bind(consoleTable, { database, mode: 'persistent' }).layer`, and runs no setup.
