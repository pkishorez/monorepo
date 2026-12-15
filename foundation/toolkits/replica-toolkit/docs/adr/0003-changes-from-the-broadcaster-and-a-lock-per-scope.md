---
status: superseded by [ADR 0005](0005-one-replica.md), with `@kestack/std-toolkit/replica`, the module it was written for
---

# Changes come from the StdTable's Broadcaster, and fetching is one lock per scope

The first Replica elected one Leader per Instance, which ran every tab's
Windows, recorded which tab had which Window open, and told the others
which scopes were Caught Up, over a Doorbell. It took six kinds of row and
many Messages to keep tabs in agreement.

Now each Instance's database has a Channel: the StdTable broadcasts every
Entity it writes, `put` and `transact` included, and the Store relays it to
every tab with that database open, over a BroadcastChannel named as
`sharedBroadcaster(database)` names its own. Each Instance hears only its
own database. A tab shows a heard Entity when its scope is open there and
its `_u` is newer than the row shown. IndexedDB has no change events of its
own, so a tab that comes back into view reads its open scopes again.

A scope is fetched by the tab that holds its Web Lock,
`<database>/<collection>/<scope>`, while it has the scope open and its Gate
is open. A tab first asks for the lock without waiting, and one given is
held from then on, so no tab takes it between looking and holding; a tab
that finds it held is told so, and treats a scope that has synced as fresh.
When the holder lets the scope go, or its Gate closes, the next waiting tab
takes over. No Leader per Instance, no Doorbell, no record of other tabs'
Windows.

Writes race only when the lock changes hands or a Mutation writes what a
Strategy writes: a transaction that loses tries again, reading anew, and the
newer `_u` wins. A scope's cursor row is this device's own bookkeeping, so
its `_u` is always newer than the one stored, even when the clock went back
since. The StdTable broadcasts a write in the same uninterruptible step that
commits it, and an Instance that closed broadcasts nothing.
