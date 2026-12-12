# put stores another system's Entity as it is

A keyed entity surface has `put(entity)`, `put(entities)`, and `putOp(entity)`. Each takes an **Entity** in the encoded form it arrived in, `{ value, meta: { _e, _v, _u, _d } }`, and stores it keeping its `_u` and `_d`. When no item is stored, it inserts. When the stored `_u` is older, it replaces the whole item. When the stored `_u` is the same or newer, it does nothing and reports `skipped`. Each Entity is reported as `{ status: 'written' | 'skipped', entity }`.

The reason is a local replica, such as IndexedDB in a browser, keeping copies of a backend's Entities. Every other write stamps a fresh local `_u` with `nextUlid`, so a replica could not keep the backend's `_u`. Yet that `_u` is what the replica pages and converges by. There was also no way to say "store this whether or not it exists": `insert` fails when the item is present, `getAndUpdate` fails when it is missing, and both take a value or a partial, never an Entity. Newer-wins on `_u` is the rule sync already uses for convergence. Putting it in the write makes a page that arrives late, or twice, harmless.

How it behaves:

- **Read through the entity schema.** The Entity is decoded through `schema.entity`, so an older `_v` migrates and `_e` must name this entity. A `_v` newer than this code knows fails with the `DatabaseError` reason `NewerVersion` (entity, version, latestVersion), found with eschema's `findOutdatedVersion`. A caller can skip it and warn instead of treating it as bad data. Any other invalid Entity fails with `DecodeFailed`, as reads do. Validation happens when the op is built, before any read, as `insertOp` does.
- **Stored in the latest version.** The value is encoded again at the latest version, so the stored `_v` is the latest, with the given `_u` and `_d`. This matches what any other write stores. A later reader never migrates it again. Keys, index keys included, come from the decoded latest value, exactly as other writes derive them.
- **Guarded like every read-then-write.** The write carries `not-exists` when nothing was read, or `updated` with the read `_u` otherwise. If another writer, such as a second tab, moves the item in between, the condition fails. `put` then re-reads and decides again, up to `retries` times (default 3), as `getAndUpdate` does.
- **A tombstone is stored as a tombstone.** `_d: true` writes a soft-deleted item, so reads treat it like any other delete: visible by default, hidden by `excludeDeleted`.
- **Broadcast only what was written.** A written Entity is broadcast, with its latest value and the given meta. A skipped one broadcasts nothing. The write and its broadcast are one uninterruptible step, so a write that committed is always heard.
- **`putOp` in `transact`.** As ADR 0006 requires, the op reads nothing. `transact` reads the item, and the op decides at commit time. A `putOp` that is newer writes the item under the same conditions. One that is not newer still contributes one item, a check asserting `updated` with the `_u` it read, and yields `null` at its position. That keeps ADR 0006's rule that every op contributes exactly one item: the outcome report stays aligned, and a skip still asserts what it relied on. If the stored item moves before commit, the batch fails as `stale`, and the caller retries as with any op.
- **A batch.** `put(entities)` validates every Entity first, so one bad Entity writes nothing. Inside the batch, newer also wins: for two Entities with the same key, the one with the newest `_u` is kept and the other is `skipped`. The rest goes through `transact` in atomic chunks of 100 `putOp`s. A chunk that fails on a condition is re-read and retried whole. A batch of more than 100 is therefore atomic per chunk, not as a whole. Results keep the order given.

What it does not do:

- It does not merge. The given Entity replaces the stored item whole. A partial belongs to `getAndUpdate`.
- It does not compare values. Only `_u` decides. Equal `_u` is treated as the same write.
- It does not mint or check `_u` format, and it does not compare clocks between systems. A local write stamps a local `_u`, which a later `put` compares like any other `_u`. Keeping one format per deployment is the caller's job, as core says.
- It is not on single entities. Their `put(value)` already exists and writes a value. A singleton from another system has no case yet.
- It does not change the contract. Adapters still only see conditional puts and checks, so memory, IndexedDB, SQLite, and DynamoDB need no change.

Rejected:

- A blind write with `lastWriteWins`. A late, older page would overwrite newer data.
- A skipped `putOp` that writes nothing. As ADR 0006 explains, a batch would lose the assertion it relied on, and the positional outcome report would shift.
- Keeping the given encoded data at its own `_v`. A reader would migrate it on every read, and the stored form would differ from other writes.
- Per-item results with an `outdated` status in a batch. That would add a second way to report the same failure. A caller that wants to keep the rest of a page reads its Entities through `schema.entity` first and puts only those it can read.
- An unchunked batch limited to 100. A caller storing a larger page would have to chunk it by hand.
