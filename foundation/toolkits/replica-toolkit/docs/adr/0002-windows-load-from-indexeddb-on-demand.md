---
status: superseded by [ADR 0005](0005-one-replica.md), with `@kestack/std-toolkit/replica`, the module it was written for
---

# Windows load from IndexedDB on demand

Showing every row the Store holds made a large Replica slow to open and
large in memory, when a page reads one wallet's entries.

Each Instance's Collections use TanStack DB's `on-demand` sync mode. A live
query's `where` reaches `loadSubset`: an `eq` on a Collection's `by` field
opens one Window, an `inArray` one per value, anything else the whole
Collection. Only those rows are read from the StdTable, a Window through a
secondary index on its `by` field, and written into the Collection before
the load settles. Each scope is counted by the loads that hold it; once
none does, after the GC Time, the rows no other open scope holds leave the
Collection, never the Store, and its Strategy stops. TanStack DB never
removes rows on unload: eviction is the adapter's job.

Rows arrive already decoded and migrated by the StdTable, so the
Collections carry no schema. A key the Collection holds is written as an
update, a new one as an insert, and an older `_u` changes nothing.

A row the Collection shows leaves it when it leaves every open scope: a
heard write that moves it to a Window not open here takes it away, as a
tombstone does, and a scope read again drops the rows it showed that the
Store no longer returns there. Tombstones heard or read in an open scope
are remembered, by key, until the scope goes: a load that read the Store
just before another tab's delete committed never shows the older row.
