# db/idb — Ubiquitous Language

The in-browser IndexedDB adapter. Mirrors the single-table topology defined in [[db]] — **partition key**, **sort key**, **item collection**, `IndexDefinition`, **StdTable**, **entity surface** — over an IndexedDB object store. It is the browser sibling of [[sqlite]]: a sync-compatible local store, not a DynamoDB emulator. This glossary defines only where IndexedDB diverges from the shared kernel. See the root `CONTEXT-MAP.md`.

## Language

**IDB database**:
A connection to one IndexedDB database, opened by name with `IDB.database`; `IDB.setup` and `IDB.layer` take it. Several StdTables may share one, each in its own **Store**.
_Avoid_: IDB binding (retired term), IndexedDB Table runtime.

**Record**:
The adapter's **native item**: the physical representation of a **stored item** as a structured-clone object. It has `pk`, `sk`, `_e`, `_u`, `_d`, `_v`, and `data` at the top level. Secondary key properties use the attribute names declared by `IndexDefinition` without adapter-specific renaming.
_Avoid_: row, document.

**IndexedDB item schema**:
The adapter's **item schema**: one table-parameterized two-way Effect Schema between a **stored item** and an IndexedDB **Record** (`itemSchema(table): Schema<NativeItem, StoredItem>`). Writes run the decode direction, reads the encode direction, and malformed Records fail as parse errors. It performs no I/O.
_Avoid_: item codec, encodeItem/decodeItem pairs.

**Store**:
The IndexedDB object store of one StdTable, named by `tableName`. The **partition key** and **sort key** together form its composite key path. One database can hold multiple stores.
_Avoid_: `storeName` (retired term), alias, collection.

**IDB databases**:
Every IndexedDB database an app keeps, listed in one place, one level at a time: a level's own databases, and its groups, each with one copy per id. Names are built from the list (`app:device`, `app:account:<id>:saved`), a level hands the one below it only its own copy, and a group keeps only the ids it is told to, deleting every other id and every name the list no longer has. A listed name owns the databases named under it with `/` (`app:account:<id>:replica/todos`): they are kept and deleted with it.
_Avoid_: namespace, database path, prefix, `IDB.prune` (retired term).

**Sparse index**:
A secondary index that simply skips **Records** missing its key fields — IndexedDB's native index behavior, matching DynamoDB's sparse-GSI semantics.

**IndexedDB read consistency**:
Primary, LSI, and GSI access patterns observe the latest committed IndexedDB state available to the transaction.

**Auto-versioned setup**:
The setup discipline where the adapter owns the database's version number, bumping it only when a declared **Store** or **Sparse index** is missing or incompatible, or a migration needs a version change. The version change creates additive topology only; setup writes index keys and moves Records after it, in transactions of their own. One tab does this at a time, under a Web Lock. A database name given to this adapter belongs to it; no other code may version that database.
_Avoid_: migration, manual upgrade.

**Stored snapshot**:
The table snapshot a **Store** keeps among its own **Records**, as the internal entities of [[db]].
_Avoid_: Contract store (retired term), metadata store.

**Buffered transaction**:
The atomicity model for `transact()`: operations are validated into plain descriptors first, then applied together in one native IndexedDB transaction. There is no interactive begin/commit — IndexedDB transactions cannot span foreign async work.
_Avoid_: begin/commit/rollback, session.

**Optimistic update**:
The concurrency stance for read-modify-write: the write re-checks the **Record**'s `_u` inside the **Buffered transaction** and fails if another writer (e.g. a second browser tab) got there first. The caller retries.
_Avoid_: locking, last-write-wins.

IndexedDB failures are normalized into the shared [[db]] `DatabaseError` as an `OperationFailed` reason whose `cause` retains the browser error.
