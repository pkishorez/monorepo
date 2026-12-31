# @kestack/std-toolkit/rpc

Use a StdTable through the RPC connection an application already has.

## Who owns the table

The client defines the entities, validates values and computes keys. The
host runs stored item operations. A conditional transaction crosses the
connection as one request and runs on the underlying database.

Merge `StdTableRpc.group` into the API and provide its handlers alongside
the other handlers. The host chooses what the connection may access.
Grant this API only to a caller that owns all the data it can reach,
including hard deletes and stored snapshot records.

## Client-defined tables

```ts
import { IDB } from '@kestack/std-toolkit/idb';
import { StdTableRpc } from '@kestack/std-toolkit/rpc';

const api = calls.merge(StdTableRpc.group);
const handlers = StdTableRpc.handlers(IDB.storage({ database }));
```

Give each owner a dedicated IndexedDB database and build the handlers
per connection. The client chooses logical table names within that database.
It sends index descriptions, and checks the snapshot, reindexes and
migrates using its own entity code. The host manages physical stores and indexes.

## A table the host already manages

```ts
const prepared = Effect.gen(function* () {
  const at = { database, tableName: 'people' };
  yield* SQLite.setup(migrations, { ...at, mode: 'persistent' });
  return StdTableRpc.handlers(
    StdTableRpc.prepared(table, SQLite.layer(table, at)),
  );
});
```

The host prepares the table and owns its migrations. Both sides must agree
on the table definition. The host accepts only that logical table name.
The same approach works with Memory, IndexedDB and DynamoDB.

## Client

```ts
const program = Effect.gen(function* () {
  const at = { client, tableName: 'people' };
  yield* StdTableRpc.setup(migrations, { ...at, mode: 'persistent' });
  yield* insert.pipe(Effect.provide(StdTableRpc.layer(table, at)));
});
```

Run `setup` once for a client-defined table, under the rules of
[IndexedDB](../idb/README.md). It does nothing where the host prepares the
table. Two clients that migrate one table at once do not mix: the second is
refused with `already-running`. Build the Layer again when the connection
changes.
