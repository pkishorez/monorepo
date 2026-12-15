# One Replica, in a package of its own

Supersedes ADRs [0001](0001-a-read-is-a-kabuki-data-entry-over-a-live-query.md),
[0002](0002-windows-load-from-indexeddb-on-demand.md),
[0003](0003-changes-from-the-broadcaster-and-a-lock-per-scope.md) and
[0004](0004-each-replica-is-its-own-capability.md). They were written for
`@kestack/std-toolkit/replica` and were moved here, unchanged but for their
status, when that module was deleted.

The repo had two engines that keep a copy of backend data in the browser:
std-toolkit's `replica` module and `@kestack/replica-toolkit`. Both put
TanStack DB collections over a local store, share them between tabs and are
read as Kabuki `data`. Every fix had to be made twice, and an app could bundle
both.

`@kestack/replica-toolkit` is the one that remains. `@kestack/std-toolkit`
has no `replica` any more, and no longer knows Kabuki or TanStack DB.

## Why this one

- **Any Schema, any backend.** The old module kept only std-toolkit Entities.
  Here a row is any Effect Schema, and Entities plug in through the
  `std-toolkit` door.
- **One value is as easy as a list.** A Single covers what Kabuki's Query
  cache did, in the same storage, Groups and queries.
- **The owner of the data is written down.** A Group's path says whose rows
  they are, so signing out is one `clear`. The old module had one flat Key per
  Replica, and one database per Key.
- **The layers are right.** std-toolkit describes and stores data, also on a
  server. A browser copy read by Actors is a use of it, not a part of it.

## What carried over

- A read is a Kabuki `data` entry over a live query, and a missing Service does
  not compile (0001, 0004).
- A query's `where` picks what loads and syncs (0002). A Window is now a
  Partition, which may pin several fields.
- One Web Lock per partition, and no leader for the whole app (0003).

## What did not

- **Rows are not in a StdTable.** Storage is a small driver of its own for
  OPFS, IndexedDB and memory.
- **The copy is not migrated.** A changed Schema starts a new, empty copy.
  Entities still read forward through their ESchema.
- **An answer holding an Entity newer than the app fails whole** and backs off.
  The old module left that Entity out and stopped the scope until a reload.
- **`OnOutdated` is the client's to run**, not this package's: see
  `versionedClient` in `@kestack/rpc-toolkit`.

## Considered

- **Keep both**: rejected, for the double work above.
- **Keep the old names on top of the new engine**: rejected. Every reader was
  in this repo, so each was moved, and no shim is left to look after.
