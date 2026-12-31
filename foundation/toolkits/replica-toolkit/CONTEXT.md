# Replica Toolkit

A copy of backend data in the browser, kept on disk, read by Kabuki Actors
and changed by optimistic mutations. The whole design is in
[usage.md](usage.md).

## Language

**Storage**:
Where the copy is kept, chosen once at boot with a prefix: OPFS SQLite,
IndexedDB or memory. Definitions never name it, so real, fake and test modes
run the same code. Two prefixes never see each other.
_Avoid_: store, database, persistence layer

**Group**:
A node of the ownership tree (`RootGroup`, `AccountGroup`, …) whose keys make
a path. Clearing a Group removes everything beneath it, on disk, in memory
and in every tab; `keep` clears every id not given. A Group imports no
Collections.
_Avoid_: scope, namespace, owner

**Collection**:
Many rows of one Schema under a Group, kept as a TanStack DB collection and
read through `.at(keys)` or `.group(selection)`. Defined with
`Replica.collection`; an Effect Service with a `.layer`.
_Avoid_: table (the storage word), store, list

**Single**:
One value per key under a Group: a profile, a month's billing summary, any
plain API call. A Collection with one row per args key, so it shares
everything a Collection has, and is read with `.data` / `.read` itself.
_Avoid_: query (that is a Query), resource, singleton

**Preference**:
One value a person chose on this device, such as a switch in Settings, with
a default until they do. It has no backend and belongs to no Group, and is
read as the plain value. Defined with `Replica.preference`.
_Avoid_: setting (that may live on a backend), flag, option

**Partition**:
A slice of a Collection named by the fields it pins (`Partition.by`), or the
whole of it (`Partition.all`), each with its own sync and saved state. A
query's `where` picks the first Partition whose fields it pins.
_Avoid_: shard, window, page

**Sync strategy**:
How one Partition stays fresh: `Sync.oldToNew` (a cursor, catching up then
polling), `Sync.newToOld` (newest page first, paging back on `loadOlder`) or
`Sync.snapshot` (the whole list, diffed). Runs only while something reads it,
in one tab at a time.
_Avoid_: fetcher, loader, poller

**Query**:
A named TanStack DB live query over Collections and Singles, with joins,
read as one ReplicaResult. Defined with `Replica.query`.
_Avoid_: selector, view, live collection

**Mutation**:
A named change to the backend: optimistic writes applied at once across
Collections and Singles, the `run` call, and a `commit` that lands the
confirmed rows before the optimistic layer drops. Its `args` is a Kabuki
Message case. Defined with `Replica.mutation`.
_Avoid_: action, command (a Kabuki word), write

**Transaction**:
One run of a Mutation while it is not done: pending or failed, and with a
`queue` also queued or unreadable, typed by its Mutation
(`_tag`, `args`, `error`, `attempts`). `Replica.transactions` lists several
Mutations' as one union, with `retry` and `dismiss`.
_Avoid_: job, outbox entry, request

**Outbox**:
Where the changes of Mutations with a `queue` are kept on disk until the
backend has them. Built once with `Replica.outbox`.
_Avoid_: offline queue, job queue

**Line**:
The changes whose `queue` gives the same string. They are sent one at a time,
in the order they were made; lines do not wait for each other.
_Avoid_: channel, topic, queue key

**`$sync`**:
The per-row status a view adds: `{ status: 'synced' }`, or
`{ status: 'pending', op }` while an optimistic write is on the row. Beside
it are `$<group key>` fields, such as `$account`. `Replica.value` strips
every `$` field.
_Avoid_: dirty flag, status column

**ReplicaResult**:
What a read holds: `Pending` before anything is saved, `Success` with the
value and `fetching`, `stale`, `paused`, `hasOlder`, or `Failure` with the
error and the last good value. A read of many sources is `fetching` or
`stale` if any source is.
_Avoid_: query state, AsyncResult, loading state

## Words to avoid

- **Cache** for the whole package: the copy is kept, synced and changed, not
  only cached. Say Replica, or the local copy.
- **Store**: say Storage for where it is kept, Collection or Single for what
  is kept.
- **Optimistic update** for a whole change: the change is a Mutation; its
  optimistic writes are one part of it.
- **Subscribe** for reading: an Actor reads with `.read`; `subscribe` is a
  Sync strategy option for a backend that streams.
