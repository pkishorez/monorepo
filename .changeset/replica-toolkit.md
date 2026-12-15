---
'@kestack/replica-toolkit': patch
---

First release. `@kestack/replica-toolkit` keeps a copy of your backend's data in the browser for a Kabuki app: shown at once on the next visit, offline too, then brought up to date.

**Minor**

- `Replica.collection` keeps many rows and `Replica.single` one value, both on TanStack DB.
- `Replica.query` is a live query an Actor reads in its `data`.
- `Replica.mutation` shows a change at once, sends it, and takes it back if the backend refuses. `Replica.transactions` lists what is pending or failed.
- `Sync.oldToNew`, `Sync.newToOld` and `Sync.snapshot` fetch a list in order, newest page first, or whole. Each can poll or follow a stream. `RetryAfter` sets the first wait after a failure.
- `Partition.by` syncs only the part of a Collection a query asks for.
- Groups keep each account's data apart, and clear it at sign-out.
- Pick where rows live with `/opfs`, `/idb` or `/memory`. Tabs share one copy.
- `/std-toolkit` gives `stdEntity`, `stdSingle` and `stdRow` for std-toolkit's entities.
- A Schema that changes starts a new copy and fetches its rows again, so an old tab keeps working beside a new one.
