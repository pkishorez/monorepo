# Storage

How `src/storage/` keeps tables and shares them between tabs. The Service
it implements is `ReplicaStorage` in `src/contract/`.

## The parts

```text
src/storage/
├── index.ts     what replica/ gets from storage, through src/index.ts: mapTable
├── opfs.ts      door "./opfs": ReplicaOpfs wires the OPFS driver to tabs
├── idb.ts       door "./idb": ReplicaIdb wires the IndexedDB driver to tabs
├── memory.ts    door "./memory": ReplicaMemory, and .shared() for multi-tab tests
├── rpc/         door "./rpc" for a client and a host sharing a connection
├── tables/      makeStorage(driver, tabs): the whole ReplicaStorageShape
│   ├── handles.ts  the open handles of one runtime: changes heard, removals
│   └── locks.ts    gates and table locks over a Locks
├── tabs/        how tabs share: tabsFor(multiTab), locks and the bus
│   ├── locks.ts    webLocks and inProcessLocks
│   └── bus.ts      browserTransport, memoryTransport, silentTransport
└── drivers/     one StorageDriver each; a driver imports nothing beside it
    ├── memory/     memoryDriver, memoryStore, mapTable, and scan
    ├── idb/        idbDriver: connection and upgrades, requests and keys
    └── opfs/       opfsDriver: its SQL, and storage errors
```

An entry file is the only place a driver meets tabs: it passes
`makeStorage` a `StorageDriver` (open a table, list paths, drop one path)
and a `Tabs` (`locks`, `transport`). IndexedDB is handed `scan` from the
memory driver for filters it cannot answer from an index.

- `tabs/locks.ts`: one `Locks` shape with two makers: `webLocks` over
  `navigator.locks`, and `inProcessLocks`, a FIFO shared/exclusive lock in
  plain memory. A `webLocks` lock granted after the Effect that asked for it
  was interrupted is let go at once, `ifAvailable` ones too.
- `tabs/bus.ts`: one `Transport` shape with three makers: `browserTransport`
  (a `BroadcastChannel`), `memoryTransport` (one process, for
  `ReplicaMemory.shared()`), and `silentTransport`.
- `tabsFor(multiTab)` picks Web Locks and a `BroadcastChannel` when
  `multiTab` is on and the page has them, and in-process locks with no
  channel otherwise.
- `mapTable()` is the one map-backed table. The memory driver keeps one per
  path; a `persist: false` definition opens a fresh one, handed down from
  `src/index.ts` so `replica/` never imports `storage/`.

## Names

Every name is under the scope `replica/<encodeURIComponent(prefix)>`, so a
prefix holding `/` or `-` never reaches into another prefix.

| What               | Name                             |
| ------------------ | -------------------------------- |
| IndexedDB database | `<scope>/<table>`, one per table |
| OPFS SQLite file   | `<scope>`, one per prefix        |
| BroadcastChannel   | `<scope>`                        |
| `lock(name)`       | `<scope>/lock/<name>`, exclusive |
| a table held open  | `<scope>/table/<table>`, shared  |
| a subtree's gate   | `<scope>/tree/<path>`            |

`<table>` is the table's path and its shape: `<path>/@<shape>`.

## Shapes

`open({ path, shape, indexes })` opens the table that `path` has in that
shape, so the rows and meta of one shape are never read in another. `list`
gives a path once, whatever its shapes, and `remove` drops them all. A path
segment is URI-encoded, so none but a shape's starts with `@`.

Once a table is open, storage deletes the path's other shapes, in the
background. It takes each one's lock only if it is free: a shape some tab
still has open stays, and goes the next time the table is opened. Until then
both are on disk.

## Writes and changes

`write` applies `put`, then `remove`, then `meta` in one transaction. An id
in both `put` and `remove` ends up removed. A meta value of `undefined`
deletes the key. An empty change writes nothing and tells no one.

After the write, the change goes out on the channel. The write and its
notice are one uninterruptible step (`tables/handles.ts`): a write that
lands is always told, even when its caller is interrupted. Every other runtime
gives it to each of its open handles of that table, on their `changes`
stream. The writing runtime does not: its other handles of the same path
hear nothing. `changes` only carries what arrives while it is being read,
and it ends when its handle's scope closes.

## Remove: the gate and the handshake

Two kinds of lock guard a table. Each path and each of its ancestors has a
gate, `<scope>/tree/<path>`; `x/a/b` has the gates `''`, `x`, `x/a` and
`x/a/b`. Each table also has its own lock, `<scope>/table/<table>`.

`open(spec)`:

1. makes the handle known to its runtime, so a removal told from now on
   completes its `removed`, even while it is still opening;
2. takes every gate of its path in shared mode, root first;
3. takes its table's lock in shared mode, held until the handle closes;
4. opens or creates the table, then lets the gates go;
5. deletes the path's other shapes that no tab has open.

`remove(under)`:

1. takes the gate of `under` in exclusive mode. No open at or below
   `under` can start until it is let go, and it is granted only once every
   open under way there has made its table;
2. tells every runtime, itself included, so each open handle there has its
   `removed` Effect complete;
3. lists the tables at or below `under`, and takes each one's lock in
   exclusive mode, in path order, which waits until every runtime has
   closed its handles;
4. drops each table and lets every lock go.

A table opened while `remove` holds a gate above it waits until the drop is
done, and then starts empty. Two removals of the same path wait for each
other at its gate; two of overlapping subtrees, such as `x` and `x/a`, take
different gates and then table locks in the same path order, so neither
can hold a lock the other waits for while waiting for one it holds.

The owner of a handle must close its scope when `removed` completes.
`remove` waits for as long as one handle stays open, in any runtime and in
its own: calling `remove` from inside the scope of a handle it removes,
without closing that handle on `removed`, never ends. Nor does one whose
owner keeps it open until another open under the same subtree returns:
that open waits at the gate.

## Filters and indexes

`read({ index, values })` matches rows whose top-level fields named by
`index` equal one of the tuples in `values`. `null` matches `null` and a
missing field. An empty `values` matches nothing. Every driver gives the
same rows: a value matches only a value of the same type, so `true` never
matches `1` and `'1'` never matches `1`, and an object never matches.
`src/storage/tests/parity.test.ts` checks this across all three.

- memory compares each field with `Object.is` (`scan`).
- IndexedDB makes a native index per entry of `TableSpec.indexes`, on
  `value.<field>`, named by the fields as JSON. A table opened with an index
  it lacks is upgraded to the next version; other tabs close their
  connection on `versionchange` and open it again on their next read. A
  filter uses the index when it is one of the table's indexes and every
  value is a string or a finite number other than `-0`; anything else, or
  an index the table was not opened with, reads every row and filters them
  with the memory driver's `scan`.
- An IndexedDB table has at most one connect in flight. Every read and
  write after a `versionchange` waits for that one. It runs in the table's
  scope, not the caller's, so an interrupted caller does not stop it; a
  connection that succeeds after the table closed, or after its open was
  interrupted, is closed at once, and so is one whose check fails. An open
  that was interrupted aborts its upgrade, so it never makes a database that
  a `remove` after it did not see.
- OPFS keeps rows as JSON text and makes one SQLite index per entry, on
  `json_extract(value, '$."<field>"')`. Each value is matched with its JSON
  type too (`json_type`): a boolean by `'true'` or `'false'`, a string as
  text, a number as an integer or real, `null` as missing; anything else
  matches nothing.

## OPFS layout

One SQLite file per prefix, in a pool from
`@kestack/std-toolkit/db/sqlite/opfs`. The driver needs only the pool's
type from that package; the app makes the pool with
`OpfsSQLite.pool({ name, worker })`.

| Table            | Holds                                            |
| ---------------- | ------------------------------------------------ |
| `replica_tables` | `id`, `path` (`<table>`): each table it keeps    |
| `replica_meta`   | `tid`, `key`, `value` (JSON): meta of each table |
| `r<id>`          | `id`, `value` (JSON): the rows of table `id`     |

## Tests

The storage tests sit in `src/storage/tests/`. `suite.ts` is one suite every
driver runs: `ReplicaMemory.shared()`, memory over `webLocks` with a fake
async lock manager (`fake-locks.ts`, whose grants arrive late, as a
browser's do), IndexedDB on `fake-indexeddb` with Node's own Web Locks and
`BroadcastChannel`, and OPFS on std-toolkit's `testOrigin()`, where each tab
is a page of one origin. `remove.test.ts` races `remove` against opening
tabs on in-process locks (those of `ReplicaMemory.shared()`) and on the fake
async lock manager, pausing the driver's `open` and `drop` to hold a race
open: a removal during an open, a table opened during the final drop,
overlapping removals from two runtimes, and a handle mounted in another
runtime. `parity.test.ts` reads the same filters from all three drivers.

## Storage over RPC

Merge the group into your host API. Build the handlers once per connection
with storage selected by the host. A client can read and remove everything
in that prefix, so give it a prefix of its own.

```ts
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';

const api = calls.merge(ReplicaRpc.group);
const handlers = Layer.merge(
  otherHandlers,
  ReplicaRpc.handlers(ReplicaIdb.layer({ prefix })),
);
```

Serve `api` with those handlers through a transport that supports concurrent
calls, streams and cancellation. The client uses `ReplicaRpc.layer(client)`
where it would otherwise supply `ReplicaIdb.layer`. Its Collections, Singles,
sync strategies and runtime-local objects stay in the client. Only values
supported by the transport can cross the connection.

The host keeps a table open while its Open stream is subscribed. That
stream returns the handle and delivers changes and removal notices.
A Lock stream holds the host lock while the client runs its Effect.
Close the server scope when the connection ends to release both, including
when the client disappears. The host prefix stays private. Client inspection
shows the host engine and the local prefix `rpc`.
