# Tables

`src/replica/tables/` is the core `read/` and `write/` build on: Collections,
Singles, the live tables behind them, and sync. It hands `read/` and
`write/` two narrow sets of operations, `reads` and `writes`, through
`replica.ts`. The words are in [usage.md](../usage.md); this page says
which part owns what, and how the parts talk.

## The parts

```text
src/replica/
├── replica.ts        makeReplica: wires tables/, read/ and write/ and hands each its operations
├── kabuki.ts         the Kabuki binding: command, data, follow
├── group.ts          Replica.root / child / keep / clear
├── inspect.ts        Group.inspect: the Inspection schema, its stream and snapshot
├── read/             Replica.query, ReplicaResult, observe (docs/query.md)
├── write/            Replica.mutation and Replica.transactions (docs/mutation.md)
└── tables/
    ├── collection.ts   Replica.collection: its TableSpec and how it plans, refreshes and targets writes
    ├── single.ts       Replica.single: args, $key and fetch resolved once; persist and refetchOnFocus chosen here
    ├── definition.ts   what both share: codec, defaults, fingerprint, versions, where tables are kept, the Layer
    ├── service.ts      the Service each layer builds: makes its tables, its sources, focus
    ├── directory.ts    the one registry of open tables in a runtime: eviction, group clear, paths
    ├── reads.ts        `reads`: describe a source, lease planned partitions, refresh, loadOlder
    ├── writes.ts       `writes`: `.at(source)` gives writes, confirms, refreshed; `.group(source)` gives refresh
    ├── source/         .at / .group: TanStack DB collections over tables
    │   ├── sources.ts    the sources of one definition, and when an idle one is cleaned up
    │   ├── view.ts       one TanStack DB collection fed by row changes
    │   └── select.ts     selectors, group keys
    └── table/          one live table per path
        ├── table.ts      composes the three owners below
        ├── handle.ts     the storage handle: one scoped open attempt at a time
        ├── rows.ts       row publication: the rows in memory and who hears them
        ├── stored.ts     the stored row layout
        └── sync/       partitions: who reads them and who keeps them fresh
            ├── partitions.ts  composes leases and runs for one table; refresh and older by key
            ├── lease.ts       readers, sync demand, disk readiness, GC
            ├── run.ts         one partition's run: gate, leader lock, backoff
            ├── requests.ts    refresh and loadOlder requests, with completion
            ├── status.ts      PartStatus, its one transition function, freshness, combine
            ├── partition.ts   Partition.by / all, Where, plan
            └── strategies/    Sync.oldToNew / newToOld / snapshot, fetchOne
```

## Who owns what

Every arrow points from a parent to a child. A child never holds its parent:
it gets callbacks.

| Owner                | Owns                                                                                | Talks to                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `service.ts`         | one definition's sources and focus listener; how its tables are made                | opens its tables through the directory, as one of their owners                               |
| `directory.ts`       | every open table of one runtime (`ReplicaStorage.local`), its eviction, group clear | `table.suspend` / `resume` / `retire` / `inspect`; each owner's `added` / `idle` / `evicted` |
| `source/sources.ts`  | `.at` and `.group` sources, by id                                                   | `table.watch(listener)`; mounts through the callback the service gives                       |
| `table/table.ts`     | one path: a handle, rows and partitions                                             | passes each owner the callbacks it needs                                                     |
| `table/handle.ts`    | the storage `Table` and the scope it lives in                                       | `heard(change)` and `removed()` callbacks                                                    |
| `table/rows.ts`      | the rows in memory, the listeners, the one serial path                              | `covered(id, row)` and `meta(meta)` callbacks                                                |
| `sync/partitions.ts` | the runs by partition, the requests of each run                                     | `read`, `meta` and `save` callbacks from the table                                           |
| `sync/lease.ts`      | each partition's readers, sync demand, disk readiness and GC                        | `load`, `start`, `stop`, `evicted` callbacks from `partitions.ts`                            |
| `sync/run.ts`        | one partition's run                                                                 | publishes `StatusEvent`s; the requests it is handed                                          |

### A table handle

`handle.ts` opens the storage table once per attempt, in its own scope
forked from the layer's. The attempt opens the table in the definition's
shape and starts listening to `changes` and `removed`. Only then
is the `Table` handed out. A failed or interrupted attempt closes its scope,
so nothing it opened stays open, and the next caller opens again. `close`
waits for an attempt in flight and closes it. The handle only gets an `open`
Effect: a table with `persist: false` opens a fresh map table (the memory
driver's, passed down from `src/index.ts`) through the same path, so it is
closed like any other and dropped on `close`.

### Row publication

`rows.ts` is the one owner of a table's rows in memory. Every change to them
goes through it, under one lock, one at a time:

- `write`: a local or synced write, storage first, then memory;
- `confirm`: a mutation's answer, the same way, but without `version` only
  the rows that did not change since that write began, and says when one it
  left out is `outdated`;
- `update`: reads the row from disk and writes the changed row;
- `heard`: a change another tab wrote;
- `load` and `reload`: a partition's disk read, and a focus reload;
- `drop`: closes the handle and empties memory, for a clear;
- `prune`: drops rows no partition covers any more.
- `retire`: closes the handle once every change queued before it is done,
  for an eviction.

A write's storage commit and its publication are one uninterruptible step:
once the row is on disk, memory, the views and the partition meta hear it,
even when the caller is interrupted. Storage does the same one level down
(`src/storage/tables/handles.ts`): a write that lands is always told to
other tabs.

A `load` or `reload` reads outside the lock and applies its result inside
it, with two checks. A row published after the read began is newer than
what was read, so the read leaves it alone. And each `drop` starts a new
generation: a read that began before it is discarded, so rows read before a
clear never come back after it. Views get changes through
`watch(listener)`: the current rows first, then every change.

### Partition leases

A reader takes a lease with `lease(key, syncs)`. A lease's `syncs` is the
reader's: a `.cachedOnly()` reader never syncs, and its status never says
it waits on sync, even when another reader of the same partition syncs. The
first reader reads the partition from disk (`loading-disk`); the first
syncing reader starts its run once the disk read is done. When a syncing
reader mounts a part whose disk copy is stale, the part is `catching-up`
before the mount resolves, so the first result already says `fetching`. The
last syncing reader stops the run; the last reader starts `gcTime`
(`gc-waiting`), after which rows no other partition covers leave memory.
Disk keeps them.

When a table's last partition is evicted, every owner cleans up its `.at`
and `.group` sources that nothing loads, and the directory retires the
table: under the rows lock, after every row change queued before it, it
closes the handle and, if no partition is held and nothing else is queued,
forgets the table and tells its owners (their sources stop watching it).
Until then the path stays reserved: opening it gives the same table, so a
write queued during the eviction lands in the table its views watch. A
change queued during the close makes it try again once that change is
done. The directory is the only list of open tables; a service asks it
for its own. A source resolves its table when it is attached or read, so a
source still held by the app reaches a new table for the same path, made
when it is used. A table with `persist: false` drops its in-memory store, so
the next read fetches.

### Status

`status.ts` holds the only way a partition's status changes:
`transition(status, event)`. The lease publishes `Loaded`, `Released`,
`Held` and `Reset`; the run publishes `Leading`, `Following`, `Paused`,
`Phase`, `Fetched`, `Failed` and `Recovered`; storage writes and changes
heard publish `Saved`. A failed disk read (`LoadFailed`) keeps its error
until a later load succeeds or a fetch (`Fetched`) writes the rows again.

One freshness rule decides whether a value is stale: `staleTime` from
`checkedAt`, or, without `staleTime`, checked before it was mounted. The
mount, a focus refetch and a follower's `fetching` use it: a fresh Single
read in a second tab is neither fetching nor stale. A partition marked
`stale` is stale whatever its `checkedAt`.

A follower whose copy is stale cannot fetch, so it broadcasts `Joined`. A
leader that is `idle` or `polling` fetches again; one that is `live` saves
`checkedAt` as now, since its rows are current, and opens nothing; one that
is catching up or backing off does nothing more. The save ends the
follower's wait.

## Paths

A Group's keys make a path; a table's path is its group path and its name:
`account/acct-1/computer/mac-1/todos`. Key values are URI-encoded. Clearing a
group calls `ReplicaStorage.remove` on its path and broadcasts the path, so
every tab drops it, in storage or only in memory.
`keep` lists the stored tables under `<parent>/<name>` and clears every id
not given.

A table's path can be the prefix of a group's: a Collection named
`computer` beside `AccountGroup.child('computer')` lives at
`account/a1/computer`, above `account/a1/computer/mac-1/todos`. So a table
never calls `ReplicaStorage.remove` on a table's own path: only a Group's
`clear` and `keep` remove a subtree, and those mean it.

## A live table

A runtime has one live table per path (`table/table.ts`). Every service
built from the same definition over one storage runtime shares it: each is
an owner, and the table is suspended and its fibers stopped only when the
last owner leaves, so its fibers run in a scope of their own, not in the
service that made it. A second definition that opens the same path is a
mistake and throws `two definitions open the table <path>`.

A table's shape is a hash of the Schema and the stored layout. Storage keeps
each shape of a table apart, its rows with the sync meta that describes them
(`sync:<partition>`), so a cursor is never read beside rows it does not
describe. A changed Schema starts empty and syncs again, and so does one that
changes back. The partition's lock and topic are named by path and shape too:
a tab still on the old Schema syncs its own copy, and neither tab waits for
the other, or hears it. Storage deletes the old copy once no tab has it open:
see [Shapes](storage.md#shapes).

### What a stored row holds

Drivers index and filter on top-level fields of the stored value, but a
Schema may encode a row into another shape (`stdEntity` keeps
`{ value, meta }`). So `stored.ts` lays each row out as

```ts
{ $row: encoded, $projectId: 'p1', $assigneeId: 'u1' }
```

`$row` is the Schema's encoded row, and every field a partition is defined
on is kept next to it, prefixed with `$`, as its decoded value. The indexes
a table asks for are on those `$` fields (`[['$projectId'], ['$assigneeId']]`),
and a partition's disk read filters on them. A partition on the id reads by
`get`. The contract does not change: it is still an opaque value with
top-level fields.

### Versions

When a Collection or Single has `version`, a row is never put over a newer
version of it: a write (a sync page, a local write, a confirmed mutation)
compares each row with the one in memory, or on disk, and keeps the newer;
a change heard from another tab or read back by `reload` does the same in
memory. Equal versions are written, so a local edit that keeps the version
lands. Without `version` the last write wins, with one exception: a
mutation's answer. `rows.ts` numbers every change to a row; a write takes a
number when it begins (`begin`), and its answer (`confirm`) is left out for a
row with a later one. So an answer never covers what a live list brought
meanwhile, and of two quick writes the later one stays, whichever answers
first. A row left out because of anything but a later answer, and that
differs from its answer, is `outdated`: nobody can tell which of the two is
newer, so the mutation refreshes its source. A `version` needs no such
request. The check and the write run
one at a time per table in a runtime; two tabs writing the same row at once
can still race on disk, and each tab keeps the newer in memory.

### Clear, keep and a removed table

`clear` and `keep` go through the directory, the one owner of a group
clear. It suspends every table under the path, in memory or not, removes the
path from storage, and resumes them, even when the remove fails. When the
remove succeeds, it broadcasts the path on
`@kestack/replica-toolkit/cleared`.

Suspending stops the runs, empties the rows through `rows.drop` (the views
see them leave, and a disk read still in flight is discarded) and closes the
handle, waiting for an open in flight. Partitions nobody reads are dropped.
Partitions a mounted reader still holds are kept: on resume they are marked
loaded and empty (there is nothing left on disk), and the syncing ones start
their run again. A later write shows in the same views, so a mounted reader
is never left dead.

Every other runtime resets each table once, by the one path that reaches
it. The directory knows when a table is opened whether storage keeps it:

- A stored table is reset by storage's remove notice, and only by it. Its
  handle hears `removed`, and the table suspends and resumes itself.
  Suspending stops the runs and closes the handle, so the removing tab can
  take the table's lock; without that, `remove` never ends. Resuming
  restarts its runs, whose first open waits at the gate until the drop is
  done, so they start from an empty table and fetch. The notice is sure to
  come even when the broadcast is not: a remove that fails after telling
  every tab, a direct `ReplicaStorage.remove`, or a tab closed before it
  broadcasts.
- A table kept only in memory is never seen by storage, so the directory's
  broadcast listener resets it, the same way.

The broadcast never touches a stored table. A second reset would drop the
rows the first one fetched, and a `staleTime` would then skip the fetch,
leaving a mounted reader with nothing.

## Sync

`runPartition` (in `sync/run.ts`) runs one partition:

1. While the gate is closed it is `paused`.
2. It takes the Web Lock `<path>#<partition>`; while another tab holds it,
   it is `following` and sees that tab's writes through `Table.changes`.
   `refresh` and `loadOlder` from a follower are broadcast on
   `replica/<path>#<partition>` to the tab that syncs, with a request id.
3. Holding the lock, it reads the saved meta `sync:<partition>`
   (`{ state, checkedAt, stale, failures, error, hasOlder }`), skips the fetch while
   `staleTime` has not passed, and runs the strategy.
4. A failure is saved in the meta, and it retries after `RetryAfter`, 1
   second by default, then twice as long each time, up to 30s
   (`backing-off`). Cached rows stay. The failure count drops back to 0
   only when the run reaches a steady phase: `idle` or `polling`, the first
   rows heard while `live`, or the strategy ending. A page that lands while
   catching up keeps the failure, so a catch-up that works followed by a
   `subscribe` or `fetchNewer` that fails keeps backing off, and the result
   stays a `Failure` with its value.

A strategy gets a `Runner`: the row codec, its saved state, `emit` (write
rows and state in one storage write), `held` (the rows the partition has now), `phase`, `recovered` (the failure is
over), and `older` (run a page each time `loadOlder` is asked). `refresh` restarts the strategy.

### A refresh and its completion

Each refresh is a request with its own completion (`sync/requests.ts`). The
run takes every waiting request when it starts the strategy, and completes
them when that run reaches `idle`, `polling` or `live`, ends, fails, or
stops. A follower's request is broadcast with its id; the leader completes
its copy and broadcasts `Done` with the id, which completes the follower's.
A save that lands before then, such as a page of the same catch-up, does
not complete it.

A refresh of a partition with no run in this tab (no syncing reader, or a
`.cachedOnly()` one) saves `stale: true` and is broadcast too, keeping
`checkedAt`, so it still says the partition was fetched once, then completes at once. The next reader of that partition, in any tab,
finds it stale and fetches, even after its lease was collected.

`newToOld` keeps its stretches as a value: `stretches.ts` gives the next
value for each page (the newest page, a newer page, an older page), and the
fetch loop applies page results one at a time. Once the newest page is in,
the forward fetches run beside the older ones: `initialPages`, those that
close a gap between stretches, and `loadOlder`. Older fetches take turns, so
each starts below the last. A failed page of `initialPages` or of a gap is
logged and tried again by itself, waiting as `RetryAfter` says: the forward
fetches go on, and the failure is not in the partition's status. A failed
`loadOlder` page fails the run.

| Strategy | State saved                    | Pages                                                                  |
| -------- | ------------------------------ | ---------------------------------------------------------------------- |
| oldToNew | `{ cursor }` (an encoded row)  | `fetch({ after })` ascending, until no progress                        |
| newToOld | `{ stretches, reachedOldest }` | `fetchOlder({ before })` descending, `fetchNewer({ after })` ascending |
| snapshot | nothing                        | `fetch()` or each list of `subscribe()`, the whole list, diffed        |

A snapshot with `subscribe` and no `fetch` opens the stream once and is
`catching-up` until its first list. That list is emitted, then `recovered`,
then the phase is `live`, in that order: the rows and `checkedAt` are saved
before a waiting refresh is completed, and the list itself proves the stream
works. With a `fetch` too, only a list heard while `live` proves that. A
stream that ends before its first list fails; one that ends later is opened
again after `RetryAfter`. An oldToNew with `subscribe` and no `fetch` runs the
same way: its first batch is every row after the cursor, and it is opened
again after the newest row it has seen.

A saved cursor or stretch the Schema cannot decode, such as one a newer app
saved, is not used: the strategy starts from the beginning.

Rows are ordered by `version(row)`, or by id when no `version` is given.
`deleted(row)` rows are removed (tombstones), on every strategy and on a
Single's `fetch`. A Single's strategy is wrapped so that its one value is
stored under its args key.

A snapshot is compared with the rows the partition holds (`held`), not with
the list before it, so a row a mutation or an `upsert` put there leaves too
once a list does not carry it. With `fetch` they are the rows held when the
fetch began: one written while it ran is not judged by it. The diff gives the ids gone from its list as `missing`, not
`remove`: one is removed only when the row stored for it is still in this
partition (its partition fields still match). A task that moved from
project `p1` to `p2`, stored by another partition, is not deleted by
`p1`'s next snapshot.

## Partitions and `Where`

`Where` is an OR of clauses; each clause maps a field to the values it may
equal. `Where.fromExpression(expression, alias?)` reads a TanStack DB `where`
(`eq`, `inArray`, `and`, `or`; anything else leaves the field free).
`plan(partitions, where, cachedOnly)` gives, per clause, the first partition
whose fields the clause pins, or `all`; with neither it fails, unless
`cachedOnly`, which reads the whole table from disk and syncs nothing.

## Rows a view shows

A row shown by `.at(keys)` or `.group(selection)` is the decoded row plus:

- `$sync`: `{ status: 'synced' }`, or `{ status: 'pending', op }` while an
  optimistic write is on it;
- `$<group>` for every group key (`$account`, `$computer`);
- `$key` on a Single's row: its canonical args key.

`.at` views key rows by id (a Single's by `$key`); `.group` views by
`<path>|<id>`. `Replica.value(row)` drops every `$` field.

## Choices made at definition time

`collection.ts` and `single.ts` each build a `TableSpec` and an `Access`
once, when the definition is made. Nothing later asks what kind a
definition is.

| Choice           | Collection                                    | Single                                                 |
| ---------------- | --------------------------------------------- | ------------------------------------------------------ |
| `keep(storage)`  | on disk                                       | on disk, or a map table when `persist: false`          |
| `focus(table)`   | nothing                                       | a focus refetch when `refetchOnFocus`                  |
| `versions`       | by `version` when given, else last write wins | the same                                               |
| `access.canSync` | always                                        | `.at` only                                             |
| `access.keys`    | the partitions `plan` picks for a `Where`     | the one partition of its `$key`                        |
| `access.refresh` | the partitions this tab holds                 | `.at`: its key; `.group`: every key held or stored     |
| `access.target`  | rows by id                                    | the one row of its `$key`; no empty id is ever written |

`define` in `definition.ts` takes the spec, the access and the shape, and
gives the tag, the Layer and the hidden service link every source carries.

## The operations tables/ gives

A source is what `.at(...)`, `.group(...)` and `.cachedOnly()` return: a
TanStack DB collection with its details under `SOURCE`. `replica.ts` hands
`read/` the `reads` object and `write/` the `writes` object; neither imports
`tables/`. The types they hand over (`Read`, `Leased`, `Observed`, `Target`,
`GroupTarget`) are declared once, in `src/contract/`.

| Operation                      | Gives                                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `reads.describe(source)`       | `{ name, cachedOnly, canSync }`, or `undefined` when it is not a Replica source          |
| `reads.lease(reads)`           | scoped `Leased`: the planned partitions, read from disk; `status()`, `listen`, `parts`   |
| `reads.refresh(reads)`         | refresh the planned partitions; one this tab does not hold is marked stale and asked for |
| `reads.loadOlder(reads)`       | load older rows of the planned partitions that have them                                 |
| `writes.at(source).writes`     | optimistic `insert` / `update` / `delete` (a Single's work on its one row)               |
| `writes.at(source).confirms`   | `insert`, `upsert`, `remove`, `refresh`, written to storage                              |
| `writes.at(source).refreshed`  | refresh, then wait until each request completes, at most 30s                             |
| `writes.group(source).refresh` | refresh every partition of the group, the same way                                       |

A `Read` is `{ collection, alias, where }`, where `where` is the IR
expressions that touch that alias. A plan that no partition serves fails
with `ReplicaPlanError`.

A live query also leases by itself: each view loads its subsets
(`loadSubset`) through the service, so a source in a live query syncs while
that query lives. A Query still leases explicitly to get the status of
exactly the partitions it reads.

## Kabuki

`kabuki.ts` is the one place that speaks Kabuki. `X.data` is
`kabuki.data(resultSchema(rowSchema, errorSchema?))`; `X.read(argsFn)` is
`kabuki.follow(argsFn, (args) => stream)`. Commands are
`kabuki.command(name, run)`: its Effect's errors are logged and it ends with
no Message unless `run` returns one.

`Replica.requires(...defs)` collects each definition's `services`, once
each. A query, mutation or transaction list contributes by having
`services: ReadonlyArray<Context.Key>` (the `Requiring` interface).

## A Single's snapshot and prefetch

`Single.effect.snapshot(args)` mounts the value and returns the first result
that is not `Pending` and not `fetching`. A disk value that is stale is
never that result: its partition is `catching-up` from the moment it is
mounted, so `snapshot` waits for the fetch and returns the fresh value, or a
`Failure` with the stale value kept. A fresh disk value (within `staleTime`)
is returned at once, without a fetch. `prefetch` is `snapshot` with its
value dropped: when it ends, the value on disk is fresh, or the fetch
failed.

`Single.effect.refresh(args)` only asks for a fetch, so a `snapshot` right
after it may still give the old value. `Single.effect.latest(args)` asks, waits
for that fetch to end, at most 30s, and gives the result: the new value, or a
`Failure` with the old one kept.

## Inspect

`inspect.effect.stream` sends a value only when it differs from the last
one. It lists storage again only when this runtime opened or cleared
a table; a table another tab made shows once something here changes the
layout. `inspect.effect.snapshot` always lists storage.

## State per runtime

The directory (open tables and their owners, the clear listener, layout count, inspection tick) lives in
`ReplicaStorage.local`, never in a module variable, so `ReplicaMemory.shared()` can run several runtimes in one
process. Fibers run in the layer's scope.

## Known limits

- A `.group(...)` view lists the tables on disk when it is read; a table
  created later shows once something in this runtime opens it.
- An optimistic write shows only in the view it was made on: an `.at` write
  does not show in a `.group` view of the same rows until it is confirmed.
- A Single's value must be an object (its row is the value's fields).
- When a Collection is defined with `sync: () => …` (no keys used), the
  strategy's row type is not inferred from the schema: write
  `Sync.oldToNew<Row>(…)`.
