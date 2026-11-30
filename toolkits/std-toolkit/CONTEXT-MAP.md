# Context Map

std-toolkit is a cluster of bounded contexts. Each context owns its own ubiquitous language in a local `CONTEXT.md`. The same word may carry a different meaning in two contexts — that is intentional; each definition is scoped to its own context.

## Contexts

- [core](./src/core/CONTEXT.md) — the shared spine: the **Entity** model, **Entity Meta**, **Broadcaster**, **Change Notice**, and the base error. Every other context builds on these terms.
- [eschema](./src/eschema/CONTEXT.md) — versioned, self-migrating schemas (schema evolution).
- [snapshot](./src/snapshot/CONTEXT.md) — semantic contract capture, inspection, comparison, and rendering for ESchemas and database tables.
- [db](./src/db/CONTEXT.md) — the single-table storage kernel shared by the database adapters.
  - [db/dynamodb](./src/db/dynamodb/CONTEXT.md) — DynamoDB adapter specifics.
  - [db/sqlite](./src/db/sqlite/CONTEXT.md) — SQLite adapter specifics.
  - [db/idb](./src/db/idb/CONTEXT.md) — in-browser IndexedDB adapter specifics.
  - [db/memory](./src/db/memory/CONTEXT.md) — ephemeral, runtime-independent Memory adapter specifics.
- [sync](./src/sync/CONTEXT.md) — the sync engine, its TanStack DB integration, Sync Strategies, and Sync adapters.
- [replica](./src/replica/CONTEXT.md) — Kabuki-native sync: Replicas, their Instances and Windows, Reads through an Actor's `data`, and Mutations.

## Relationships

- **core** is the shared kernel for the whole toolkit. eschema, db (dynamodb/sqlite), and sync all speak its **Entity** / **Entity Meta** vocabulary.
- **eschema → core**: an **Entity**'s meta carries eschema's `_v` **version**; an ESchema's **entity schema** (`X.entity`) converts a whole Entity, migrating its value to the latest version. eschema uses core's Entity and Entity Meta; core does not depend on eschema.
- **snapshot → eschema**: snapshot consumes ESchema's public introspection, including eschema's **snapshot type** description of each version's encoded side, to describe every schema a table reaches, and the table snapshot document is itself an ESchema so a stored document migrates forward like any row; eschema does not depend on snapshot.
- **db → core, eschema**: the adapters persist core **Entities** whose `value` is validated by an eschema schema.
- **db → snapshot**: `TableSnapshot.capture` reads a table's topology and registered entities through a structural type, so snapshot never imports db. db imports snapshot for **Adapter setup** alone: setup captures the table snapshot and compares it with the **Stored snapshot**, the three internal entities every table keeps in itself. No layer and no request runs snapshot. The per-table Vitest test lives in snapshot and never touches a database.
- **alchemy → db, snapshot**: `@kestack/std-toolkit/alchemy` makes deployed tables exist and runs db's snapshot check at deploy, against the **Stored snapshot** in the table, refusing a deploy that is not upgradable before the table is touched. Its baseline is in the table, not in Alchemy state. Nothing depends on alchemy.
- **db, alchemy → migrations**: setup and the Alchemy providers call `src/migrations/` through fixed entry points, to move data from a layout an earlier release wrote; a migration copies what it needs of the old layout and imports nothing that may change.
- **db (dynamodb ↔ sqlite ↔ idb ↔ memory)**: a **Shared Kernel**. The single-table topology — **partition key**, **sort key**, **item collection**, `IndexDefinition`, **Table** — is defined once in [db](./src/db/CONTEXT.md); sqlite, idb, and memory mirror dynamodb's topology and each child context records only its divergences.
- **sync → core**: accepts [[core]] **Entities**, ignores an Entity from a newer version as an **Outdated Application**, exposes their latest values in Collections and to Mutation Callbacks, and interprets `_u` for convergence and the Settle Window.
- **sync → db**: realizes its **Sync Store** through a compatible database adapter; the Sync adapter chooses which (Memory, IndexedDB, or SQLite), changing durability, not Sync behavior.

- **replica → core, eschema, db**: like sync, it carries core **Entities**, reads them through each ESchema's **entity schema**, and keeps them in one StdTable per Replica, a database per Instance, written with `put` and heard through core's **Broadcaster**. It shares no code with sync; sync stays for React apps.

## Term collisions (same word, different context)

- **Partition** is a [db](./src/db/CONTEXT.md) word only: a physical single-table slice (an **item collection** sharing one **partition key**). Sync's lazily loaded subset is a **Window** in [sync](./src/sync/CONTEXT.md).
- **Collection**, **Strategy** and **Window** mean the same idea in [sync](./src/sync/CONTEXT.md) and [replica](./src/replica/CONTEXT.md), but each context owns its own definition. **Leadership**/**Leader**, **Doorbell** and **Std Sync** are sync words only; replica says **Replica**, **Instance** and **Scope**, and fetches one Scope per lock.
