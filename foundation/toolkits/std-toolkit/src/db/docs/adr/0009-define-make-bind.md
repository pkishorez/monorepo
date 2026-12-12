# A StdTable is defined, made, then bound

A StdTable is built in three steps, and each step gives back a plain value:

```ts
// 1. Define the table: its topology only.
const table = StdTable.define('app')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

// 2. Define entities on it. A built entity is a description: no methods.
const todos = table
  .entity(Todo)
  .primary({ pk: ['listId'] })
  .index('GSI1', 'byDone', { pk: ['done'] })
  .build();
const settings = table.singleEntity(Settings).default({ theme: 'light' });

// 3. Make the StdTable: the table and every entity it holds, in one place.
export const App = StdTable.make(table, { todos, settings });

App.todos.insert(todo); // Effect<…, DatabaseError, StdTableService<'app'>>
App.transact([App.todos.insertOp(a), App.todos.deleteOp(b)]);
App.snapshot; // the table's snapshot, captured from code

// 4. Bind it to one physical table. Nothing connects yet.
export const AppSQLite = SQLite.bind(App, { database, mode: 'persistent' });

AppSQLite.setup; // deploy: create the table and enforce App.snapshot
AppSQLite.layer; // use: provide to the program
```

## Why

Before this, building an entity registered it into a mutable list on its table (`registeredEntities`), and the built entity carried every operation. Setup, snapshot capture, IndexedDB's store preparation, and `drift` all read that list. So what a table meant depended on which modules had been imported, and in what order:

- An entity module not yet imported when setup ran was missing from the snapshot. Nothing said so. `expectTableShippable` could only warn "import the modules that define them".
- `captureTable` cached by the list's length, because the list could still grow after the table was built.
- `todos.insert` needed only `StdTableService<'app'>`. That type proves a database is bound for the table, not that `todos` is part of it. An entity left out of setup still wrote rows, under indexes and a snapshot that setup never enforced for it.
- An adapter's layer and its setup took two separate configs, so the physical name and mode used to deploy a table could differ from the ones used to read it.

## Decisions

**`StdTable.define` describes the topology.** `define(name).primary(pk, sk).lsi(…).gsi(…).build()` returns a table definition: the logical name, the primary key, and the secondary indexes. Its only methods are `entity` and `singleEntity`.

**Entities are defined on the table definition, and a built one is inert.** An entity's key paths are checked against its table's indexes, so it can only be defined from the table. `table.entity(schema).primary(…).index(…).build()` and `table.singleEntity(schema).default(value)` return a description: name, schema, key paths, and a reference to the table definition. It has no `insert`, `get`, `query`, or any other operation. `todos.insert` is a type error.

**`StdTable.make(table, { …entities })` closes the set.** It returns the StdTable: topology, `entities`, `snapshot`, and the table-wide operations (`transact`, `subscribe`, `scan`, `drift`, `reindex`, `dangerouslyRemoveAllItems`, `storedSnapshot`), plus one entity surface per record key. `App.todos` is the only way to reach an entity's operations, so an entity that is used is always one that setup enforces.

The types reject:

- an entity defined on another table (its table name differs);
- a record key that names a StdTable member, such as `snapshot` or `transact`.

`make` throws when:

- an entity's table definition is not the one given, even under the same name;
- one entity appears under two keys, or two entities share a name;
- an entity defined on the table is not in the record.

The last check needs the table definition to remember the entities defined on it. It keeps them in a private registry used only for this check. Setup, the snapshot, and the adapters read `App.entities`, which comes from the record. The registry sees only entities defined before `make` runs, so every adapter's `setup` runs the check again. Setup runs later, at deploy or at start, so an entity defined after `make` but before setup fails the deploy instead of being skipped silently.

**`<Adapter>.bind(App, config)` names one physical table.** It returns a binding with `layer` and `setup`, built from one config, so deploy and use always agree on the physical name and mode. Binding connects to nothing.

| Adapter   | Binding                                                        | `setup`                                                                                                                                                                                          |
| --------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SQLite    | `SQLite.bind(App, { database, tableName?, mode })`             | Creates or alters the table under its snapshot (ADR 0020).                                                                                                                                       |
| IndexedDB | `IDB.bind(App, { database, storeName?, mode, onBackfill? })`   | Prepares the store. The layer also runs it on first open, since IndexedDB changes schema only in an open request.                                                                                |
| DynamoDB  | `DynamoDB.bind(App, { tableName, region, credentials, mode })` | Creates a missing table, refuses one whose keys differ from the code's, then checks and records the snapshot. Deployed tables evolve through `DynamoDB.table` in `@kestack/std-toolkit/alchemy`. |
| Memory    | `Memory.bind(App)`                                             | Only the entity check. A Memory binding is one in-process table: every layer built from it shares its items.                                                                                     |

**The schema is enforced only by `setup`.** The layer never reads or checks the stored snapshot. In a serverless runtime a layer is built per request, and enforcing there would cost a read on every request. Setup runs where nothing waits on it: at deploy, at process start, or in a Durable Object's constructor. That setup runs before the layer is used is a deployment rule; code cannot link the two, since they usually run in different processes. A layer used on a table that was never set up fails on its first read or write.

## Consequences

- `StdTable.make(name)` becomes `StdTable.define(name)`. `StdTable.make` now takes the definition and the entity record.
- `table.registeredEntities` is gone. Snapshot sources read `entities`. The snapshot cache no longer counts entities.
- `SQLite.make`/`setup`, `IDB.make`/`setup`, `DynamoDB.make`, and `Memory.make` are replaced by `bind`. Adapter-native operations stay: `SQLite`'s `setUpFromSnapshot`, `DynamoDB.createTable`/`deleteTable`/`describeTable`/`getTableDefinition`, `IDB.database`/`prune`.
- `StdTable` has a fixed set of reserved member names. An entity cannot be keyed by one of them.
- Stored data does not change. An item's `_e` is its schema's name, not its record key.

## Rejected

- **Entities chained onto the table** (`define(…).entity('todos', …).make()`). This proves the whole set at compile time with no registry, but every entity must be written in one file, inside a callback. Builders read better, and the runtime check covers the gap.
- **Operations on the entity definition, with a runtime membership check.** `todos.insert` would compile and fail only when run. One way to reach an entity, proven by types, is simpler.
- **Entities under `App.entities.todos`.** That avoids reserved names, but every call site gets longer. Reserved names are a short, fixed list.
- **Checking the snapshot when the layer is built.** It costs a read on every serverless request; see above.
- **Keeping `make` on adapters.** `make` now names the StdTable step, and `make` plus a separate `setup` let deploy and use disagree on the physical table.

Amends ADR 0004: its "logical definitions" and "configured adapters and layers" sections are replaced by this one. Its behavioral decisions stand.

Amended by [ADR 0010](0010-namespaced-table-and-entity-surfaces.md): entity surfaces move under `App.entities.<key>`, metadata under `App.meta`, maintenance helpers to `StdTable.*`, transaction ops under `.tx`, and destructive entity ops under `.danger`.
