# @kestack/std-toolkit/db/idb

IndexedDB adapter that realizes a StdTable on a reusable in-browser database connection.

## Big picture

IDB implements the StdTable contract on top of one IndexedDB database. Each StdTable becomes an object store with indexes for its secondary indexes. The store is prepared the first time the table opens the database, which is how IndexedDB works, under a required `mode`. Preparing first compares the table's snapshot with the one the store keeps among its own records, as three internal entities ([ADR 0020](../../../docs/adr/0020-the-snapshot-lives-in-the-table.md)). A `persistent` store refuses a breaking change with `SetupRefused` and is never wiped; it reindexes its rows for a change that needs a backfill. A `disposable` store is cleared on a breaking change, and for a change that needs a backfill it reindexes or clears, as `onBackfill: 'reindex' | 'wipe'` chooses (`reindex` by default). A persistent store never becomes disposable. Then it creates the store and its indexes and records the new snapshot. The `_std_contract` store earlier releases kept contracts in is deleted on the first open, so a disposable store from before is wiped once. The binding's `setup` does the same at a moment the page chooses, since an upgrade waits for other open tabs, and lets the page handle `SetupRefused` itself. Divergences from the DynamoDB topology are in [CONTEXT.md](CONTEXT.md); the shared vocabulary is in [db/CONTEXT.md](../CONTEXT.md). The browser sync preset uses this adapter for its Sync Store. Decisions live in [docs/adr/](docs/adr/).

## Install

See the [top README](../../../README.md).

## Exports

### `@kestack/std-toolkit/db/idb`

| Export          | What it does                                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `IDB.bind`      | Binds a StdTable to a store; returns `storeName`, `layer`, and `setup`, which prepares it now.                               |
| `IDB.database`  | Returns a reusable connection to a named IndexedDB database, cached per name and factory.                                    |
| `IDB.databases` | Lists every database an app keeps, one level at a time: its own names, and its groups.                                       |
| `IDB.each`      | A group in that list, one copy per id; a copy opens or names its databases, and the group keeps only the ids it is told to.  |
| `IDB.under`     | The Layer of a Service that carries its list, every database named under a root, emptied first if `fresh`, tidied if `tidy`. |
| `SetupRefused`  | Error raised when preparing a persistent store is refused; nothing is changed.                                               |

## Usage

### Run a program on IndexedDB

The program is the same one any adapter runs; only the layer changes.

```ts
import { Effect } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });

const idb = IDB.bind(board, {
  database: IDB.database({ databaseName: 'board' }),
  // A local copy that can be fetched again: thrown away on a breaking change.
  mode: 'disposable',
});

// The store is prepared the first time the layer opens the database.
const program = saveAndRead.pipe(Effect.provide(idb.layer));
```

- One `IDB.database` connection can serve several StdTables; each gets its own store.
- Pass `indexedDB` in the database config to use a different factory, such as `fake-indexeddb` in tests.
- `storeName` defaults to the table's logical name; `_std_contract` is reserved.
- The Sync and Replica IndexedDB stores use `mode: 'disposable'`, since the Backend holds the data.

### List every database in one place

An app lists every database it keeps once, one level at a time, on the Service that hands them out. Names are built from the list, and a group keeps only the ids it is told to.

```ts
const list = IDB.databases(['device'], {
  account: IDB.each(['saved', 'preferences'], {
    computer: IDB.each(['status']),
  }),
});

class Databases extends Context.Service<Databases, IDBLevel<typeof list>>()(
  'Test/service/Databases',
) {
  static readonly list = list;
}

type AccountDatabases = IDBLevel<typeof Databases.list.groups.account>;

const opened = (options: IDBUnderOptions) =>
  Effect.runPromise(
    Effect.gen(function* () {
      return yield* Databases;
    }).pipe(Effect.provide(IDB.under(Databases, 'connect', options))),
  );

const databases = await opened({ indexedDB });
const account: AccountDatabases = databases.account.at('a');
(await account.database('saved').open()).close();
const deleted = await Effect.runPromise(databases.account.keep(['a']));

// The full name, for code that names its own databases under it.
const name = account.nameOf('saved'); // 'connect:account:a:saved'
```

- Names are built from the list under the root: `connect:device`, `connect:account:a:saved`, `connect:account:a:computer:c1:status`.
- `nameOf(name)` gives a database's full name, for code that names its own databases under it, as a Replica Store does. A listed name owns its family: itself and every database named under it with `/`, such as `connect:account:a:replica/todos·c1`. `keep` and `tidy` keep or delete a family whole, and never read what follows the `/`, so it may hold `:`.
- A name, group or id is never empty and never holds `:` or `/`, and a group is never named `database` or `nameOf`; one that breaks this throws. Opening a name the list does not have throws too, and does not compile.
- `keep(ids)` deletes every other id with everything under it, and every database under a kept id that the list no longer names. It says what it keeps, never what it drops, so a database no one remembers still goes, and it answers the names it deleted. A group below is kept by its own level: `databases.account.at(id).computer.keep(…)`.
- A level hands the one below it only its own copy, as a Capability typed `IDBLevel<typeof Databases.list.groups.account>`, so the level below opens its databases by name and knows nothing above it.
- `IDB.under(Databases, root, { fresh: true })` deletes everything under the root first, listed or not, so a test or a Story starts with nothing. `{ tidy: true }` deletes the database named `root` and every one under it that the list does not name, such as one a past release kept; one it cannot delete is left for the next build. Pass `indexedDB` to use another factory, such as `fake-indexeddb` in tests.
