# Queries

`src/replica/read/` is `Replica.query`: a named TanStack DB live query over
Collections and Singles, read as Kabuki `data`. The words are in
[usage.md](../usage.md) section 5 and 6; it builds only on
[tables](tables.md).

## The parts

```text
src/replica/read/
├── query.ts    makeQuery: Replica.query's .args / .data / .read / .refresh / .loadOlder / .prefetch / .effect / .services
├── plan.ts     reads the built query's IR: each source, and the where that applies to it
├── live.ts     leases the sources, runs the live query, emits ReplicaResult
├── observe.ts  what Query and Single share: dedup by JSON, failures as Failure, the first settled value
└── result.ts   ReplicaResult, ReplicaSyncError and the result schema
```

`replica.ts` calls `makeQuery({ command, data, follow, reads })`: the Kabuki
binding from `kabuki.ts`, and the `reads` operations of `tables/`
([tables.md](tables.md#the-operations-tables-gives)). `read/` imports
nothing from `tables/`.

## The patterns

| Pattern | Source                                                  | What syncs                                        |
| ------- | ------------------------------------------------------- | ------------------------------------------------- |
| A       | `tasks.at({ account })` with `where(eq(projectId, p))`  | the one partition the where pins                  |
| B       | `todos.group({ account })` joined to `computers.at(…)`  | every computer of the account, and its list       |
| C       | `todos.group({ account, computer: [..] })`              | the listed computers                              |
| D       | `todos.group()`                                         | every account × computer                          |
| E       | `profile.at({ account })` joined to `billing.at({ … })` | one fetch per Single, then `.findOne()` one value |
| F       | `tasks.at({ account }).cachedOnly()`                    | nothing: disk only                                |
| G       | a Single's `.group(…)` joined across rows               | refused, unless `.cachedOnly()`                   |

Each is a test in `src/replica/read/tests/query.test.ts`.

## How a read runs

1. `build` gets each Service named in `requires` and calls `query(args,
   sources)` with a fresh `Query` builder. Building runs nothing.
2. `planOf` reads the builder's IR (`_getQuery()`). For every
   `collectionRef` in `from` and `join` (subqueries and unions walked into)
   it finds the Replica source (`SOURCE` on the collection; plain TanStack
   collections are left to TanStack) and the `where` that applies to its
   alias:
   - the query's `where` clauses are ANDed;
   - an `and` is split, and each part is kept only when every ref in it is
     on that alias (`ref.path[0]`);
   - anything mixing aliases (an `or` across two sources) leaves the field
     free (`Where.all`);
   - the kept part goes through `Where.fromExpression(expression, alias)`.
3. `live.ts` leases every planned source at once with `reads.lease(reads)`,
   which gives one combined status. A plan error (no partition serves the
   where, or rule G) ends the read with a `Failure` before any live query
   is made.
4. It creates the live query (`startSync`, `gcTime: 0`) from the same
   builder and preloads it. The live query's own `loadSubset` calls lease
   the same partitions again; leases are reference counted, so nothing
   loads twice.
5. It emits a `ReplicaResult` on every live query change and every partition
   status change, dropping repeats by JSON.

Closing the read's scope cleans up the live query and releases every lease;
the tables then stop sync and start `gcTime`.

## What a read holds

`ReplicaResult.of(value, leased.status(), { empty })` over the joined
status, so a Query is `fetching` if any syncing source is, `stale` if any
is, `paused` if any is, and `at` is the oldest `checkedAt`, or `0` when no
source was ever fetched: that is how a `cachedOnly()` read of no rows tells
"nothing saved here" from "saved, and empty". `empty` is "no
rows" for a list, and "no row" after `.findOne()`. An empty read whose
syncing sources have never synced is `Pending`; a failing source gives
`Failure` with the last value kept.

Rows are TanStack DB's rows, so they keep `$sync`, `$account`, `$computer`
and a Single's `$key`. TanStack DB's virtual fields are dropped, at the top
and in each joined row: `$hasPendingWrites` and `$origin` (`$sync` says the
same), and `$collectionId`, which counts live queries and so differs each
time a read starts, which would add a Data entry each restart. `$key` stays
on a source row (one with `$sync`) and is dropped from projections and join
wrappers.

The error is always `ReplicaSyncError`: a Query joins sources with
different error Schemas, so their errors are shown by message.

## Rule G

A Single's `.group(...)` never fetches: it is leased without sync.
A Query makes that explicit: a Single read through `.group(...)` must be
`.cachedOnly()`, or the read fails with a message saying to pin its args
with `.at(...)`. This is how "joining a parameterised Single across many
rows never fires one request per row" holds.

## Refresh, loadOlder and prefetch

`.effect.refresh(args)` builds and plans the query and calls
`reads.refresh(reads)` with the planned partition keys: it leases nothing
and starts no sync of its own. A partition this tab holds and syncs
refreshes now; any other is marked stale, so its next reader fetches at
once, past `staleTime`, and the tab that syncs it is asked to refresh.
`.effect.loadOlder(args)` asks every planned partition with `hasOlder` the
same way. `.cachedOnly()` sources are never asked. A where no partition
serves fails with `ReplicaPlanError`.

`.effect.prefetch(args)` reads the query once, as `.effect.snapshot(args)`
does, and throws the value away: every source is leased, loads from disk,
fetches only if it is past `staleTime`, and is let go when the value is
settled. A Single's `prefetch` works the same way.

`.refresh(args)`, `.loadOlder(args)` and `.prefetch(args)` are the same as
Kabuki Commands: errors are logged and they end with no Message.

## Joins

TanStack DB joins on equality only. Two Singles join on a group key they
share, such as `eq(p.$account, b.$account)`; usage.md's `() => true` is
refused by TanStack DB (`JoinConditionMustBeEqualityError`).

## Known limits

- The Replica views have no indexes, so TanStack DB logs "Join requires an
  index" and scans the joined view. Correct, but noisy.
- A `where` on a joined alias narrows that source's partitions even for a
  `leftJoin`; rows with no match fail such a where anyway.
- Functional `fn.where` clauses are not read: the fields stay free.
