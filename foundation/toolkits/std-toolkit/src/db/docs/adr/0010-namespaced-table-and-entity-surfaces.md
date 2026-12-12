# Namespaced table and entity surfaces

A `StdTable` and every entity surface it holds are split into clean namespaces instead of putting entity names, metadata, transaction ops, maintenance helpers, and destructive operations on one flat object:

```ts
export const App = StdTable.make(table, { todos, settings });

// Entities live under `entities` — no reserved entity names.
App.entities.todos.insert(todo);
App.entities.settings.set({ theme: 'dark' });

// Transactions and subscriptions stay on the table; transaction ops live under `.tx`.
App.transact([
  yield * App.entities.todos.tx.insert(a),
  yield * App.entities.todos.tx.delete({ listId, todoId }),
  yield * App.entities.settings.tx.update({ theme: 'dark' }),
]);
App.subscribe();

// Metadata lives under `.meta`; maintenance and snapshot helpers are `StdTable.*` module functions.
App.meta.logicalName;
App.meta.entities;
StdTable.snapshot(App);
StdTable.storedSnapshot(App);
StdTable.scan(App);
StdTable.drift(App, item);
StdTable.reindex(App, currentForm);
StdTable.dangerouslyRemoveAllItems(App, 'I KNOW WHAT I AM DOING');

// Destructive entity operations live under `.danger`.
App.entities.todos.danger.hardDelete(key, 'I KNOW WHAT I AM DOING');
App.entities.todos.danger.removeAllItems('I KNOW WHAT I AM DOING');
```

## Why

Putting everything flat on the table and on each entity created three recurring problems:

- **Reserved entity names.** ADR 0009 placed entities directly on the made `StdTable` (`App.todos`) alongside `transact`, `subscribe`, `scan`, `drift`, `reindex`, `snapshot`, `storedSnapshot`, `entities`, `logicalName`, `primary`, `localSecondaryIndexes`, `globalSecondaryIndexes`, and `dangerouslyRemoveAllItems`. Every new table property or helper took another name away from application entities, and `App.entities` collided with the natural name for an entity collection.
- **Noisy entity autocomplete.** A `KeyedEntity` mixed day-to-day reads and writes (`get`, `insert`, `put`, `getAndUpdate`, `delete`, `restore`, `query`, `subscribe`) with nine `*Op` transaction builders, two destructive methods (`hardDelete`, `dangerouslyRemoveAllItems`), and six metadata fields (`name`, `schema`, `kind`, `table`, `primary`, `accessPatterns`).
- **Two different meanings for `put`.** `KeyedEntity.put(entity)` stores another system's `Entity` keeping its `_u` and `_d` (ADR 0008), whereas `SingleEntity.put(value)` overwrote a singleton with a plain domain value.

## Decisions

**`StdTable` exposes only `entities`, `meta`, `transact`, and `subscribe`.**

- Application entity surfaces live under `table.entities.<key>`. Zero entity keys are reserved.
- Topology, entity definitions, and snapshot access live under `table.meta` (`logicalName`, `primary`, `localSecondaryIndexes`, `globalSecondaryIndexes`, `entities`, `snapshot`, `storedSnapshot`). Its `storedSnapshot` entries expose `.meta` rather than top-level `name`/`schema`.
- Infrequent table-wide operations move to module functions on `StdTable`: `StdTable.scan(table, options?)`, `StdTable.drift(table, item)`, `StdTable.reindex(table, currentForm)`, `StdTable.dangerouslyRemoveAllItems(table, 'I KNOW WHAT I AM DOING')`, `StdTable.snapshot(table)`, and `StdTable.storedSnapshot(table)` (replacing the standalone `storedTableSnapshot(table)` export).
- `table.transact(ops)` and `table.subscribe()` stay directly on the table because they are everyday runtime operations.

**`KeyedEntity` groups secondary surfaces under `.tx`, `.danger`, and `.meta`.**

- Direct operations stay flat: `get`, `insert`, `put`, `getAndUpdate`, `delete`, `restore`, `query`, `subscribe`.
- Transaction op builders move to `entity.tx`: `insert`, `put`, `update`, `delete`, `restore`, `check`, `unchanged`, `exists`, `notExists` (replacing `insertOp`, `putOp`, `getAndUpdateOp`, `deleteOp`, `restoreOp`, `getAndCheckOp`, `unchangedOp`, `existsOp`, `notExistsOp`).
- Destructive operations move to `entity.danger`: `hardDelete` and `removeAllItems` (replacing `hardDelete` and `dangerouslyRemoveAllItems`).
- Entity metadata moves to `entity.meta` (`name`, `schema`, `kind`, `table`, `primary`, `accessPatterns`).

**`SingleEntity` renames `put` to `set` and groups `.tx` and `.meta`.**

- Direct operations are `get`, `set`, `getAndUpdate`, `reset`, and `subscribe`. Renaming `put` to `set` reserves `put` for ADR 0008's foreign-Entity write.
- Transaction op builders move to `entity.tx`: `update` and `unchanged` (replacing `getAndUpdateOp` and `unchangedOp`).
- Metadata moves to `entity.meta` (`name`, `schema`, `defaultValue`, `kind`, `table`).

**`SQLite.setUpFromSnapshot` lives on the `SQLite` namespace.** It moves from a top-level export of `@kestack/std-toolkit/db/sqlite` onto `SQLite`, matching `SQLite.bind` and the other adapter namespaces.

## Consequences

- Entity record keys passed to `StdTable.make` have no reserved names at all. Adding future helpers on `StdTable` or fields on `StdTableMeta` can never break existing tables.
- Call sites write `table.entities.<key>` instead of `table.<key>`, `entity.tx.*` instead of `entity.*Op`, and `StdTable.<fn>(table, ...)` for scan, drift, reindex, snapshot, and table-wide wipe.
- `storedTableSnapshot` is removed from `@kestack/std-toolkit/db`; callers use `StdTable.storedSnapshot(table)`.
- Stored data, physical keys, wire formats, and the `StdTableContract` do not change.

Amends ADR 0009: its flat `App.<entity>` layout, flat table members (`App.snapshot`, `App.entities` as the definition list, `App.scan`/`drift`/`reindex`/`dangerouslyRemoveAllItems`), and flat entity `*Op` methods are replaced by the namespaced surfaces above. Its define → make → bind split, completeness checks, and binding semantics stand.
