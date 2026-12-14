# Replay and recording

Terms are in [CONTEXT.md](../CONTEXT.md): Snapshot, Log entry, Step, Seek,
Replay, Fork, Time Travel, Runtime. The decision is
[ADR 0057](adr/0057-the-instance-is-the-truth-and-the-history-is-a-devtool.md),
with [ADR 0026](adr/0026-an-instance-runs-its-own-life.md) for how an Instance
runs.

## What Kabuki keeps

Nothing of the past. Each live Instance holds its own Model, State, Props,
data and Children, and a Runtime keeps no entries. It tells whoever
subscribes the entries it played, once the Mailbox is empty. Whoever wants a
past keeps it: the Snapshot it starts from and the entries after it.
DevTools' Recorder, in
[@kestack/devtools-kabuki](../../../devtools/kabuki/README.md), is one such
keeper, and the only one in this repo.

## Recording beside a Runtime

```ts
const runtime = Runtime.make(Auth, { layer, running: false });
const start = runtime.snapshot;
const entries: Array<Entry> = [];
runtime.subscribe((played) => {
  entries.push(...played);
});
await runtime.start();
```

Work can Send as it starts, so the Runtime is made stopped, subscribed to,
then started: no entry is missed.

Each entry holds what Replay needs and who Sent it: the Path it is `to`, the
`message`, or for a Data entry the `data` a read set, who it is `from`, and
its Time, `at`. The entries are a plain list, so one Instance's story is a
filter: `entries.filter((entry) => entry.to === path)`.

## Replay

`Snapshot.replay(actor, start, entries)` gives the Snapshot after the entries.
It makes a Runtime in `mode: 'snapshot'` from `start`, plays each entry with
`runtime.apply`, and reads its Snapshot. That Runtime builds the same
Instances a live one does, with no Layer: no Worker, read, Provide or Command
runs, and nothing can be Sent to it. The same Instance code plays a Message
live and in Replay, so the two cannot differ.

`apply` plays one entry with no Emit Sent: an Emit is in the log as its own
entry, right after the one that set it off. An entry that no longer fits its
Actor is warned of once and skipped.

A tool that steps through many entries keeps one such Runtime and applies the
next entry, rather than replaying from the start each time.

## Seek and Fork

Showing a Step is the App's business, not the Runtime's. `<Kabuki of={snapshot} />`
draws a Snapshot through a Runtime in `mode: 'snapshot'`, and drops any Send
from it; `<Kabuki of={runtime} />` draws the Runtime as it is now. An app made
with `View.app` does the same through its `AppRuntime`: `seek(snapshot)`
draws a Snapshot while the Runtime runs on, `toHead()` draws the Runtime
again, and `fork(snapshot)` has the Runtime become it.

`runtime.restore(snapshot)` is the Fork underneath. All work stops, the
Instances become the Snapshot's, an Instance at the same Path is kept as the
same object, Time carries on from the Snapshot's, and the work starts again
if it was running. No Command runs.

Two rules follow:

- Work that must survive a stop, a Fork or a reload belongs in a Worker, not a
  Command. A first fetch is a Worker.
- The outside world is not rewound. Going back to an old Snapshot rebuilds the
  app, not the server, the socket or localStorage.

## What came of an entry

An entry holds only what Replay needs and who Sent it. Whether it was
handled, ignored or dropped is what `runtime.apply` says as it plays it, on a
Runtime at the Snapshot before it.

What it changed is `Snapshot.changes(actor, before, after)`: per Instance, one
added or removed, and each one kept whose State, Model, Props, data or wanted
Workers differ. Two Snapshots read around one entry share every Instance it
did not change, so the comparison walks only the path it changed.
`Snapshot.workers(actor, snapshot, path)` gives the Workers the data asks for
at an Instance, by the same rule a running Runtime starts and stops them by.

## Saving

`Snapshot.save(actor, snapshot)` writes every value through its Schema's
encoded side, so that side must be JSON-safe: a `Date` saves as
`Schema.DateFromString`, an `Option` as `Schema.OptionFromNullOr`.
`Snapshot.load` reads it back with the code as it is now, and throws if it no
longer fits. Saving entries is the keeper's choice; a log saved by DevTools
replays only against the app's code.
