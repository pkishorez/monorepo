---
status: superseded by [ADR 0005](0005-one-replica.md), with `@kestack/std-toolkit/replica`, the module it was written for
---

# A Read is a Kabuki data entry over a TanStack DB live query

A Replica used to read through a Query actor and write through an Action
Command, each with its own Model and Messages for rows, Caught Up and Never
Synced. Every change was a Message, and the actors duplicated what Kabuki's
`data` and TanStack DB already do.

A Read is now a named TanStack DB live query, read through an Actor's
`data`: `result` is the Shape's half, the Schema of a Kabuki `QueryResult`
of its rows, and `follow` the Build's. Each value set is a Data entry, so
time travel replays what the app read without running a query. One live
query is shared per name and canonical args, as Kabuki's Query cache shares
a key, and goes once no one has read it for its Replicas' GC Time.

Freshness is worked out from the cursor rows of the scopes the query
opened, never from a status channel: `Pending` while it has no rows and a
scope never synced, `stale` while a scope has not answered since this tab
opened it, `fetching` while such a scope is fetched, here with its Gate open
or in another tab, `Failure` while a Strategy fails. A scope the Store could
not read is a `Failure` too, but its load still settles: a live query whose
load failed never takes rows again, so the scope says why, and the next
read of it, by another query or the tab coming back into view, clears it. Which scopes a query opened is
recorded as it is created and preloaded: TanStack DB calls `loadSubset` in
that same call. The `subscription` it passes names the subscription, not the
live query, so it cannot map a load back to a Read.

An Instance the Store removes closes under the Reads that read it. Each
answers a `Failure` with no rows and leaves the share, so the next reader of
those args, as after signing out and in again, opens a new live query over a
new Instance. Reopening at once instead would open the database being
deleted.

A write is `Replica.mutation`, a TanStack DB optimistic action run as an
Effect, as a Kabuki Mutation is. It keeps the Backend's answer with `put`
and shows it inside `mutationFn` without awaiting the commit's receipt:
TanStack DB holds that commit until the transaction settles and applies it
with the drop of the Optimistic Changes, so no row flickers back.
