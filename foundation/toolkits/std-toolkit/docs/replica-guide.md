# Replica guide

The rules to know once a Replica is live: how a Strategy reads your Backend, what happens offline, and where the data goes when someone signs out. The [README](../src/replica/README.md) covers setup and the common shapes, the [glossary](../src/replica/CONTEXT.md) the words, and the [decisions](../src/replica/docs/adr/) why it works this way.

## A cursor is exclusive

`after` and `before` name the last Entity already read. Return Entities strictly beyond it, never the cursor itself: filter with `<` and `>`, not `<=` and `>=`. A Backend that includes the cursor still works, because a Strategy stops paging once the cursor stops moving, but it sends its last page twice. On the first call the cursor is `null`.

## The built-in Strategies

`oldToNew({ fetch, subscribe, pollEvery })` reads from the oldest change forward.

- `fetch` only: catches up page by page, then polls every `pollEvery`. Without `pollEvery` it catches up once and ends until the scope opens again.
- `subscribe` only: the Backend replays everything after the cursor, then stays live.
- Both: `fetch` catches up, then `subscribe` goes live.

A feed that ends opens again a second later, from the saved cursor, so a reconnect replays what was missed.

`newToOld({ fetch, fetchOlder, subscribe, pollEvery })` shows the newest page first, then walks back with `fetchOlder({ before })` until the Backend has nothing older, while `fetch` or `subscribe` keeps the top fresh. After a reload it shows the newest page first again, then fills the gap between it and what was saved, so nothing in between is skipped.

`wholeList({ schema, read })` is for a Backend that answers with every row each time and has no cursor.

## The Settle Window

Some Backends make a write readable a little after its `_u`: a lagging copy, several writers at once, or clocks that disagree. A cursor that has already passed that `_u` would skip the write for good. Give the Strategy `settleWindow: '5 seconds'` and it never saves a cursor newer than five seconds behind the newest `_u` it read, so every poll reads the last five seconds again. An Entity already held changes nothing, so the cost is a small overlap. The window is measured on `_u`, never on the device's clock. It is off unless given: a Backend that pushes in order through `subscribe` does not need it.

## Offline and reloads

- A Read shows what the Store holds before any request, and each Strategy resumes from its saved cursor.
- A Strategy that fails, or crashes with a defect, tries again, waiting longer each time, from one second up to thirty, and from one second again once a sync goes through. The rows stay, and the Read says `Failure` until it works again.
- `Replica.mutation` calls the Backend directly. When that fails, its Optimistic Changes are undone. A write is not kept to be sent later.
- A row saved in an older shape shows in the latest one. An Entity newer than the app knows is left out, its scope stops until a reload, and `OnOutdated` runs so the app can ask for its newest build.

## Where the data goes

Nothing is deleted on its own. The Store lists its Instances, removes one, or keeps only those you name with `prune`.

| Use case                                    | What to do                                                          |
| ------------------------------------------- | ------------------------------------------------------------------- |
| Public data                                 | A Replica with no Key.                                              |
| Data of one person                          | Their id as the Key; on sign-out, `store.remove(Pocket, id)`.       |
| Several accounts, each available offline    | One Key per account; on sign-out, `store.prune` with those to keep. |
| A shared device, or data that must not stay | `MemoryStore.make()`, so nothing is written to disk.                |

Keep the id in the Key even when sign-out removes the data: if sign-out never runs, the next person still cannot see the last one's rows.
