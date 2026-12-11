# Context Map

std-toolkit is a cluster of bounded contexts. Each context owns its own ubiquitous language in a local `CONTEXT.md`. The same word may carry a different meaning in two contexts — that is intentional; each definition is scoped to its own context. How the contexts are folders, and which may use which, is told in [the story](./docs/story.md).

## Contexts

- [core](./src/core/CONTEXT.md) — the shared spine: the **Entity** model, **Entity Meta**, **Broadcaster**, **Change Notice**, and the base error. Every other context builds on these terms.
- [eschema](./src/eschema/CONTEXT.md) — versioned, self-migrating schemas (schema evolution).
- [snapshot](./src/snapshot/CONTEXT.md) — semantic contract capture, inspection, comparison, and rendering for ESchemas and database tables.
- [db](./src/db/CONTEXT.md) — the single-table storage kernel shared by the database adapters.
  - [db/dynamodb](./src/db/dynamodb/CONTEXT.md) — DynamoDB adapter specifics.
  - [db/sqlite](./src/db/sqlite/CONTEXT.md) — SQLite adapter specifics.
  - [db/idb](./src/db/idb/CONTEXT.md) — in-browser IndexedDB adapter specifics.
  - [db/memory](./src/db/memory/CONTEXT.md) — ephemeral, runtime-independent Memory adapter specifics.
- [replica](./src/replica/CONTEXT.md) — the local copy of the Backend on each device, for Kabuki apps: Replicas, their Instances and Windows, Reads through an Actor's `data`, and Mutations.

## Relationships

- **core** is the shared kernel for the whole toolkit. eschema, db, and replica all speak its **Entity** / **Entity Meta** vocabulary.
- **eschema → core**: an **Entity**'s meta carries eschema's `_v` **version**; an ESchema's **entity schema** (`X.entity`) converts a whole Entity, migrating its value to the latest version. eschema uses core's Entity and Entity Meta; core does not depend on eschema.
- **snapshot → eschema**: snapshot consumes ESchema's public introspection, including eschema's **snapshot type** description of each version's encoded side, to describe every schema a table reaches, and the table snapshot document is itself an ESchema so a stored document migrates forward like any row; eschema does not depend on snapshot.
- **db → core, eschema**: the adapters persist core **Entities** whose `value` is validated by an eschema schema.
- **db → snapshot**: `TableSnapshot.capture` reads a table's topology and registered entities through a structural type, so snapshot never imports db. db imports snapshot for **Adapter setup** alone: setup captures the table snapshot and compares it with the **Stored snapshot**, the three internal entities every table keeps in itself. No layer and no request runs snapshot. The per-table Vitest test lives in snapshot and never touches a database.
- **alchemy → db, snapshot**: `@kestack/std-toolkit/alchemy` makes deployed tables exist and runs db's snapshot check at deploy, against the **Stored snapshot** in the table, refusing a deploy that is not upgradable before the table is touched. Its baseline is in the table, not in Alchemy state. Nothing depends on alchemy.
- **db/sqlite, db/idb → db/migrations**: setup calls `src/db/migrations/` through one fixed entry point, to move data from a layout an earlier release wrote; a migration copies what it needs of the old layout and imports nothing that may change. What an earlier release deployed and no longer does is removed by `src/alchemy/migrations/`, so the runtime never loads Alchemy.
- **db (dynamodb ↔ sqlite ↔ idb ↔ memory)**: a **Shared Kernel**. The single-table topology — **partition key**, **sort key**, **item collection**, `IndexDefinition`, **Table** — is defined once in [db](./src/db/CONTEXT.md); sqlite, idb, and memory mirror dynamodb's topology and each child context records only its divergences.
- **replica → core, eschema, db**: it carries core **Entities**, reads them through each ESchema's **entity schema**, and keeps them in one StdTable per Replica, a database per Instance, written with `put` and heard through core's **Broadcaster**.

## Term collisions (same word, different context)

- **Partition** is a [db](./src/db/CONTEXT.md) word only: a physical single-table slice (an **item collection** sharing one **partition key**). The part of a Collection a Replica loads when asked is a **Window** in [replica](./src/replica/CONTEXT.md).
