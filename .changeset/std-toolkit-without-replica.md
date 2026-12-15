---
'@kestack/std-toolkit': patch
---

`@kestack/std-toolkit/replica` is gone. `@kestack/replica-toolkit` replaces it: the same copy of your Backend's data on each device, read by Kabuki Actors, with any Schema and with single values too.

**Breaking**

- `/replica`, `/replica/idb` and `/replica/memory` are removed. Stay on `0.0.6` until you have moved.
- `@kestack/kabuki` and `@tanstack/db` are no longer peers of this package. They are peers of `@kestack/replica-toolkit`.

**How to move**

| `@kestack/std-toolkit/replica`              | `@kestack/replica-toolkit`                                                                      |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `Replica.make` and `Replica.build`          | one `Replica.collection` per Collection, with `...stdEntity(Task)` from `/std-toolkit`          |
| its Key                                     | a Group: `Replica.root().child('account')`, read with `.at({ account })`                        |
| `gate`, `gcTime`                            | the same names, on each Collection                                                              |
| `strategy`, `windows: { boardId: … }`       | `sync`, or `partitions: [Partition.by(['boardId'], …)]`                                         |
| `oldToNew`, `newToOld`                      | `Sync.oldToNew`, `Sync.newToOld` (its `fetch` is now `fetchNewer`)                              |
| a page's Entities, in encoded form          | rows: decode each with `Task.entity`, then `stdRow`                                             |
| `after.meta._u`, a row's `_meta`            | `after._u`, and `_u` and `_d` beside the row's fields                                           |
| `Query.make`, placed as a Child             | `Replica.query`, read through an Actor's `data` with `.data` and `.read`                        |
| `model.neverSynced`, `model.caughtUp`       | `Pending`, and `stale` or `fetching` on a `Success`                                             |
| `Action.make`, `Action.optimistic`, Confirm | `Replica.mutation` with `optimistic`, `run` and `commit`                                        |
| `Replicas.layer`, `Replicas.actor`          | each definition's `.layer`, merged                                                              |
| `Store.idb({ prefix })`, `Store.memory()`   | `ReplicaIdb.layer({ prefix })`, `ReplicaMemory.layer()`; `ReplicaOpfs.layer` keeps SQLite files |
| `Store`'s `remove` and `prune`              | a Group's `clear` and `keep`                                                                    |
| `OnOutdated`                                | `@kestack/std-toolkit/eschema`; `versionedClient` of `@kestack/rpc-toolkit` runs it             |

- `settleWindow` has no replacement.
- `Sync.newToOld` stops after the newest page. `initialPages: Infinity` reads everything, as before.
- An answer that holds an Entity newer than the app knows fails whole, and is tried again. Before, only that Entity was left out.
- The data is fetched again. Delete the old `replica:*` IndexedDB databases with `indexedDB.deleteDatabase`.
