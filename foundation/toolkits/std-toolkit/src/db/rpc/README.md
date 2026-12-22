# @kestack/std-toolkit/db/rpc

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
import { IDB } from '@kestack/std-toolkit/db/idb';
import { StdTableRpc } from '@kestack/std-toolkit/db/rpc';

const api = calls.merge(StdTableRpc.group);
const handlers = StdTableRpc.handlers(IDB.storage({ database }));
```

Give each owner a dedicated IndexedDB database and build the handlers
per connection. The client chooses logical table names within that database.
It sends index descriptions, runs the snapshot check and reindexes using
its own entity code. The host manages physical stores and indexes.

## A table the host already manages

```ts
const binding = SQLite.bind(table, { database, mode: 'persistent' });
yield * binding.setup;
const handlers = StdTableRpc.handlers(StdTableRpc.prepared(table, binding));
```

The host prepares the table and owns its migrations. Both sides must agree
on the table definition. The host accepts only that logical table name.
The same approach works with Memory, IndexedDB and DynamoDB bindings.

## Client

```ts
const binding = StdTableRpc.bind(table, { client, mode: 'persistent' });
yield * insert.pipe(Effect.provide(binding.layer));
```

Building the Layer opens the table. Run `binding.setup` separately to check
setup early. For client-defined tables, `mode` and `onBackfill` follow the
[IndexedDB rules](../idb/README.md). Prepared tables follow the host's mode.
Rebuild the binding when the connection changes.
