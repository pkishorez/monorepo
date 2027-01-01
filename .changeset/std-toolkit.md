---
'@kestack/std-toolkit': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** `alchemy`, `@alchemy.run/aws` and `@alchemy.run/cloudflare` must be `2.0.0-beta.88`. The first deploy upgrades the Cloudflare state store of the whole account, and an older Alchemy then refuses it: update every project that shares the store together.
- **Breaking:** `better-sqlite3` must be `13.2.0`, and `@sqlite.org/sqlite-wasm` `3.55.0-build1`.
- **Breaking:** the import paths lost their `db`: `/db` is `/table`, and `/db/sqlite`, `/db/idb`, `/db/dynamodb` and `/db/memory`, with all below them, are `/sqlite`, `/idb`, `/dynamodb` and `/memory`. `/eschema/testing` and `/snapshot/vitest` are both `/testing`.
- **Breaking:** `bind` is gone. `SQLite`, `IDB` and `DynamoDB` each have `setup(Migrations.make(App), { database, tableName, mode })`, which prepares the table, and `layer(App, { database, tableName })`, which runs on it. `Memory` has `layer(App)` alone.
- **Breaking:** `tableName` is always given. A table that passed none was called by its logical name: pass that name to keep its rows.
- **Breaking:** a layer never prepares its table, so `setup: 'onFirstUse'` is gone and IndexedDB no longer prepares a store by itself. Run `setup` once as the program or the app starts, before anything uses the layer.
- **Breaking:** a database is opened the same way everywhere: `NodeSQLite.database({ path })` and the same for `BunSQLite`, `BetterSQLite3`, `D1SQLite` and `DurableObjectSQLite`, in place of `makeNodeSQLite` and the others, `IDB.database({ name })`, and `DynamoDB.database({ region, credentials })`. `storeName` is `tableName`.
- **Breaking:** in `/alchemy`, `D1.table` and `DynamoDB.table` are `D1.setup` and `DynamoDB.setup`, which take Alchemy's id first: `D1.setup('Board', Migrations.make(App), { database, tableName, mode })`. `DynamoDB.setup` gives back `{ table, tableName }`. Give a DynamoDB table that is already deployed the id it has: under another id Alchemy makes a new table and deletes the old one with its rows.
- **Breaking:** `onBackfill`, `SQLite.setUpFromSnapshot` and `DynamoDB.createTable` are gone. `setup` does what each did.
- **Breaking:** an index can no longer have a key attribute called `pk` or `sk` in a table whose own keys have other names. In IndexedDB it wrote over the row's own key.
- **Breaking:** the snapshot in a table has a new layout, and `setup` does not read the old one. A disposable table is emptied once. A persistent one is refused as `unreadable`, with nothing changed: stop the old release, delete the old snapshot, which holds none of your rows, and run `setup` again. In SQLite that is `delete from <table> where substr(_e, 1, 10) = '__snapshot'`, and in DynamoDB every item whose `_e` starts with `__snapshot`. Do not run the `setup` of an older version on that table again.

**Minor**

- `@kestack/std-toolkit/rpc` serves a StdTable's storage through an RPC group you already have.
- `IDB.storage` opens stores for tables the client defines, in a database of their own.
- A table has versions, for a change its rows cannot take as they are, such as a new primary key. `StdTable.define('app', 'v2')` is the next one, `Migrations.step(V1, V2, { ... })` says what each row becomes, and `setup` moves the rows on every database, one version after another. The old rows stay as they are until all are moved, so a migration that fails loses nothing.
- `setup` reindexes rows by itself after a new index or a changed one, also in a persistent table.
- `DynamoDB.setup` migrates a big table in parts at once, as many as `parts` says.
- `expectMigration`, in `/testing`, checks what a step makes of the rows you give it.
- `SKILL.md`, in the package, tells an agent how to design, change and migrate a table.

**Patch**

- `D1.setup` goes on under `alchemy dev` when the local D1 restarts while it prepares the table.
