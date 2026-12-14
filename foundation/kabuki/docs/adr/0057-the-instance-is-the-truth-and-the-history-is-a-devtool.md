# The live Instance is the truth, and the History is a DevTool

**Status:** accepted

Supersedes [ADR 0009](0009-the-snapshot-is-the-truth.md) and [ADR 0048](0048-the-runtime-is-a-snapshot-kept-alive.md). Replaces the Address of [ADR 0004](0004-replay-needs-only-the-messages.md) with a Path, and moves the History of [ADR 0007](0007-the-log-is-a-tree-the-runtime-runs-in-memory.md), [ADR 0021](0021-an-app-is-saved-as-its-log-and-drawn-before-it-runs.md) and [ADR 0029](0029-a-window-compacts-the-history-into-a-restore.md) out of the package. [ADR 0023](0023-a-log-entry-is-what-replay-needs-and-who-sent-it.md) stands: an entry is still what Replay needs and who Sent it.

## Context

The Runtime kept one immutable Snapshot for the whole app. Every Message walked the tree from the root by Address, checked the Message again, rebuilt the path with `Snapshot.next`, then the live tree walked the new Snapshot to find what had changed, and React walked it a third time. A Message to one row of a thousand scanned the list three times to find the one row that changed. The History, the Address with its Invoke counts, and the second engine `Snapshot.next` existed so that Replay could run without a Runtime.

## Decision

**Each live Instance holds its own Model, State, Props, data and Children.** A Message is handed to the Instance itself, by reference. The Instance runs its Update, a pure function as before, checks what it gives, then writes it, brings its own Children in line, and tells its own subscribers. Nothing else in the tree is visited.

What happens when `row.send(message)` is called:

1. A Message Sent while another is being played waits in the Runtime's Mailbox, so one Message is played at a time, in order. An Emit is played before any Message already waiting, as before.
2. A stopped Instance drops it.
3. The Message is checked against its Actor's Schema.
4. The Update runs with what the Instance holds and the Time.
5. The Model, State and Emits it gives are checked. Nothing has been written yet, so a failed check changes nothing.
6. The new Model and State are written on the Instance.
7. A new State closes the old State's Scope and opens the new one.
8. The Instance's own Children are brought in line: `each`, `while` and `key` say which exist; new ones are made with `init` and started, gone ones are stopped, kept ones get their Props worked out again, and a Child whose Props changed tells its subscribers and brings its own Children in line.
9. The Instance's Workers and reads follow its new data; its Commands run.
10. The Instance tells its subscribers. Only its View draws again.
11. Each Emit becomes the parent's Message through the parent's slot, and goes to step 1.
12. Whoever subscribes to the Runtime is told the entries played, once the Mailbox is empty.

**A Path names an Instance**, as text: `App/Inside:downloads/files[3]`, the Address without its Invoke counts. It is fixed when an Instance is made. A Child that is made again, a new key or the same `while` holding again, has the same Path as the one before it; the old Instance object is stopped, so a Message to it is dropped. Code holding Instances needs no Path; the log, tools and `runtime.at(path)` use it.

**A Snapshot is read from the live tree, only when asked.** `runtime.snapshot` builds it from the Instances. Each Instance keeps the Snapshot it last gave and forgets it when it changes, telling its parent to forget its own, so two Snapshots taken around one Message share every Instance it did not change, and `Snapshot.changes` stays cheap.

**A Runtime runs live or as a Snapshot.** `Runtime.make(actor, { input | snapshot, layer, mode })`. `mode: 'snapshot'` builds the same Instances with no Layer, and runs no Worker, read, Provide or Command; nothing can be Sent to it. It draws a past Snapshot, a page on a server, or a preview, while the live Runtime runs on. `runtime.apply(entry)` plays one entry on a Runtime in `mode: 'snapshot'`, steps 2 to 10, with no Emit Sent: an Emit is in the log as its own entry.

**Replay is the log played on a Snapshot Runtime.** `Snapshot.replay(actor, start, entries)` makes a Runtime in `mode: 'snapshot'` from `start`, applies each entry in order, and gives its Snapshot. The same Instance code plays a Message live and in Replay, so they cannot differ.

**The History leaves Kabuki.** A Runtime keeps no entries. Whoever wants a History subscribes and keeps the start Snapshot and the entries after it. DevTools' Recorder does: it records, Seeks by Replay, and Forks by `runtime.restore(snapshot)`. The React App keeps no History: it draws its Runtime, or a Snapshot it is told to show.

## The API

```ts
// core
export { Actor, Blueprint, Command, Path, Runtime, Snapshot, Stopped };
// gone: Address, History, SavedHistory, Snapshot.next

Runtime.make(actor, {
  input?, snapshot?,          // one of them, as before
  layer?,                     // required in 'live' mode when the tree needs Capabilities
  running?: boolean,          // 'live' only; default true
  mode?: 'live' | 'snapshot', // default 'live'
});

interface Runtime<A> {
  readonly actor: A;
  readonly mode: 'live' | 'snapshot';
  readonly root: LiveInstance<A>;
  at<B>(path: Path<B>): LiveInstance<B> | undefined;
  readonly snapshot: Snapshot<A>;   // built on demand, shares what did not change
  readonly running: boolean;        // always false in 'snapshot' mode
  start(): Promise<void>;
  stop(): Promise<void>;
  dispose(): Promise<void>;
  restore(snapshot: Snapshot<A>): Promise<void>; // stop all work, become it, start again if it was running
  apply(entry: Entry): Played;                   // 'snapshot' mode only
  subscribe(listener: (entries: ReadonlyArray<Entry>) => void): () => void;
  readonly changes: Stream.Stream<Snapshot<A>>;
  now(): number;
  work(): Work;
}

interface LiveInstance<A> {           // narrowed by _tag, as before
  readonly _tag; readonly path: Path<A>; readonly key?: string;
  readonly model; readonly state; readonly props; readonly data;
  readonly children;                  // LiveInstances, by reference
  child(slot, key): LiveInstance | undefined;
  readonly workers; readonly operations; readonly stopped: boolean;
  send(message, from?): Sent;
  try(message): Tried;                // steps 3 to 5 and the Children's plan, nothing written
  until(test): Effect<LiveInstance, Stopped>;
  subscribe(listener: () => void): () => void; // this Instance only
  snapshot(): Instance<A>;            // this Instance and below, as plain data
}

Snapshot.init(actor, input?)              // a Snapshot Runtime's Snapshot
Snapshot.replay(actor, start, entries)    // the Snapshot after the entries
Snapshot.at(snapshot, path)
Snapshot.workers(actor, snapshot, path)
Snapshot.changes(actor, before, after)
Snapshot.isMany / save / load

// Entry and From keep their shape, with Path for Address:
// { to: Path, message, from, at } | { to: Path, data: { name, key, value }, from, at }

// react
interface AppRuntime<A> {
  readonly name: string;
  readonly runtime: Runtime<A> | null;
  readonly seeking: Snapshot<A> | null;  // what the Views draw instead of the Runtime
  seek(snapshot: Snapshot<A>): void;     // draw it through a Snapshot Runtime
  toHead(): void;                        // draw the Runtime again
  fork(snapshot: Snapshot<A>): void;     // runtime.restore(snapshot), then toHead
  startOver(): void;
  reopen(options?): Promise<Runtime<A>>;
  start(): void; stop(): void;
  readonly failure: Failure | null;
  subscribe(listener: () => void): () => void;
}
```

A View subscribes to its own Instance alone. A Snapshot Runtime's Instances never change, so a View draws a live app and a past Snapshot with the same code. A View's React key is its Instance object, so a Child made again under the same Path is drawn fresh.

The Snapshot's shape stays: each Instance its `_tag`, `path`, `key`, `actor`, `state`, `model`, `props`, `data` and `children`, and the app's `at`. It no longer holds `address` or `invoked`.

## Consequences

- One Message costs its own Update, its checks, its own Children, and its own subscribers. No tree walk, no Snapshot is built, and no other View runs.
- Rolling back a failed Update is free: everything is checked before anything is written.
- A Snapshot costs nothing until it is asked for, and then only the Instances that changed since the last one.
- Replay, Seek and Fork are DevTools' work, on a Snapshot Runtime. A Message log saved by DevTools replays only against the app's code; reading a saved log without the app is not supported.
- Messages stay JSON-safe, since DevTools sends them out of the page.
- A Seek Forked from no longer grows a Branch: DevTools' Recorder keeps one line and drops the entries after the Step it Forks from.
