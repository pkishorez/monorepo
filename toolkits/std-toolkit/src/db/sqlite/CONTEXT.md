# db/sqlite — Ubiquitous Language

The SQLite adapter. Mirrors the single-table topology defined in [[db]] — **partition key**, **sort key**, **item collection**, `IndexDefinition`, **StdTable**, **entity surface** — over a SQLite table. This glossary defines only where SQLite diverges from that shared kernel. See the root `CONTEXT-MAP.md`.

## Language

**SQLite binding**:
The result of `SQLite.bind` (`SQLiteBinding`): the SQLite implementation of the shared [[db]] **StdTable contract** on one physical table, with its `layer` and its `setup`. Its optional physical table name defaults to the StdTable's logical name, and its **Table mode** is required; the **partition key** is the PRIMARY KEY column (TEXT), and the **sort key** is the RANGE column (TEXT).
_Avoid_: SQLite Table runtime, SQLite adapter table, `SQLite.make`, and `SQLite.setup` (retired terms).

**SQLite row**:
The adapter's **native item**: the physical representation of a **stored item**. The configured primary and secondary key attributes are `TEXT` columns; `_e`, `_u`, and `_d` are top-level metadata columns, as is `_v`; and `data` holds the encoded value. Secondary columns use the attribute names declared by `IndexDefinition` without adapter-specific renaming.

**SQLite item schema**:
The adapter's **item schema**: one table-parameterized two-way Effect Schema between a **stored item** and a **SQLite row** (`itemSchema(table): Schema<NativeItem, StoredItem>`). Writes run the decode direction, reads the encode direction, and malformed rows fail as parse errors. It performs no SQL construction or I/O.
_Avoid_: item codec, encodeItem/decodeItem pairs.

**SortKeyCondition**:
The range operators for querying within an **item collection** — `<`, `<=`, `>`, `>=`, `=`, `between`, `beginsWith` — paired with a pk value as `KeyConditionParameters`.

**SQLite read consistency**:
Primary, LSI, and GSI access patterns observe the latest committed SQLite state.

**driver**:
The platform binding implementing the `SQLiteDriver` interface beneath this adapter. Drivers target Node, better-sqlite3, Bun, Cloudflare Durable Objects, or Cloudflare D1.
_Avoid_: adapter, backend, database runtime.

**SQLite stored snapshot**:
The [[db]] **Stored snapshot** of a SQLite physical table, kept as rows of that table, like any entity's. SQLite has no backfill, so a **Disposable table** is dropped and recreated on any change its rows cannot take, including one that needs a backfill. SQLite cannot change a primary key in place: a table found under another primary key is dropped and recreated only when the check wipes it, and otherwise refused before any item is written. The `_std_contract` table that held it before is moved into it by the `2026-11-stored-contract` [[db]] **Migration** on the table's next setup, and dropped once empty; the name stays reserved.
_Avoid_: Contract table (retired term), metadata table, schema version table.

SQLite driver failures are normalized into the shared [[db]] `DatabaseError` as an `OperationFailed` reason whose `cause` retains the driver error.
