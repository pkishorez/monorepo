---
'@kestack/replica-toolkit': patch
---

- `Sync.snapshot` works with `subscribe` alone, for a backend that pushes the whole list: the stream is opened once, and its first list is the catch-up.
- New `RetryAfter` sets how long a failed sync waits before its first retry, and before a subscription that ended is opened again: 1 second unless the app's Layer says.
- An IndexedDB table whose opening was interrupted no longer comes back, empty, after a `clear`.
- `Sync.newToOld` shows new rows while it still reads its `initialPages`, or fills a gap, where it waited for them before. `initialPages: Infinity` reads everything.
- A Schema that changes, and changes back, holds every row again: it was left with an empty list that looked synced. Each shape now has its own copy, so a tab still on the old build keeps working beside a new one, and the old copy is deleted once no tab has it open. Every copy already on disk is fetched again once.
- An app that reads a copy saved by a newer version of itself syncs from the beginning, where it failed on every try before.
- `Replica.single` takes a `gate`, as `Replica.collection` does: closed, it pauses the sync, keeps the saved value, and lets another tab sync.
- The answer a `commit` writes with `upsert` never covers a newer row: a live list brought it, or a later write to the same row answered first. `commit` can also `insert(rows)`, which adds a row only when there is none yet.
- A row put in a Collection by a `commit` or an `upsert` leaves with the first list that does not carry it. It stayed until a list had carried it once.
- A refresh that nobody reads keeps the time of the last fetch, so `at` no longer drops to `0`.
- `Sync.newToOld` tries a failed page of its `initialPages`, or of a gap, again by itself, waiting longer each time, while new rows keep coming.
- A second tab no longer waits for ever on a list another tab keeps live. On a list that is not live, opening a second tab that finds it stale makes the first tab fetch again.
- A result's `at` is `0` when none of its sources was ever fetched, where it was the time the read opened. So a `cachedOnly()` read of no rows tells "nothing saved here" from "saved, and empty".
- A package that exports a query or a Mutation can emit its types: `CollectionShape`, `SingleShape` and `ReadData` are exported. `ReplicaSyncError` is a type only; its Schema is not exported.
