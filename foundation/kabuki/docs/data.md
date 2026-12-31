# Data

An Actor owns its Model and State and is handed its Props. What it reads
from outside and does not own, whether the browser is online or a row a
server holds, is its `data`: declared once, read by a Worker the Runtime
owns, with no Message, Update or Model field to write. Core knows nothing
more of where a value comes from; a cached read from a server is a
Single or Query of `@kestack/replica-toolkit`, built on this. Why is
[ADR 0053](adr/0053-an-actor-reads-data-from-outside-as-declarative-workers.md).

## Shape and Build

```ts
// Shape: what each entry holds.
export const Panel = Actor.define('Panel', {
  requires: [Remote],
  model: { taskId: Schema.String },
  message: { Picked: { id: Schema.String } },
  data: {
    online: { schema: Schema.Boolean, initial: true },
    task: { schema: Task }, // null until a value is set
  },
});

// Build: how each one is read.
export const PanelLive = Panel.build({
  init: () => ({ model: { taskId: 'a' } }),
  on: { Picked: ({ id }) => ({ model: { taskId: id } }) },
  data: {
    online: {
      read: ({ set }) =>
        Effect.gen(function* () {
          const { online } = yield* Remote;
          yield* Stream.runForEach(SubscriptionRef.changes(online), set);
        }),
    },
    task: {
      args: ({ model }) => ({ id: model.taskId }),
      read: ({ args, set }) =>
        Effect.gen(function* () {
          const remote = yield* Remote;
          yield* set(yield* remote.task(args.id));
        }),
    },
  },
});
```

- The Shape says what each entry holds: its `schema`, and its `initial`,
  the value before any is set, `null` unless given.
- The Build says how to read it, at the top alone, never in a State: `args`,
  worked out from the Model, State and Props, and `read`, a scoped Effect
  handed the args and `set`. A one-shot read calls `set` once; one that
  follows a value calls it each time it changes and never ends.
- A Build reads every entry its Shape declares, and no other: one left out
  or one extra throws when the Actor is built.
- `args` never reads `data`, so no read waits on another. A read that needs
  another's answer belongs to a Child handed it as Props.
- A read gets Capabilities from Effect, as a Worker does, within the Actor's
  Requires.

## Reading an entry

Each entry is read as a `DataEntry`, `{ status, value }`, worked out from
what the Snapshot keeps: the last value set and the key it was set for, the
canonical JSON of the args, whatever order their fields are in. An entry
with no `args` has the key `''`.

| The Snapshot keeps       | `status`   | `value`                          |
| ------------------------ | ---------- | -------------------------------- |
| nothing                  | `initial`  | the Shape's `initial`, or `null` |
| a value for another key  | `changing` | that value, the previous key's   |
| a value for the same key | `ready`    | it                               |

`changing` lets a View dim the old value, show a spinner or hide it. The
type says which value it is: `DataEntry<A, I>` is
`{ status: 'initial'; value: I } | { status: 'changing' | 'ready'; value: A }`.

Everything that reads what an Instance holds reads `data` beside `model`,
`state` and `props`: a View, an Update, a Worker's or a Child's Condition,
`self.get`, an Operation, `try` and `until`. Typed from a Shape, it is
`InstanceOf<typeof Panel>['data']`.

## One entry, Message by Message

| What happens                            | The read                                     | The entry                                    |
| --------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| the Instance starts                     | starts for its key                           | `initial`                                    |
| `set(value)`                            | goes on, or finishes                         | `ready`: one Data entry in the log           |
| `set` of the value kept for the key     | goes on                                      | as it was: no entry                          |
| an Update that leaves the key           | left alone                                   | as it was                                    |
| an Update that changes the key          | closed; one starts for the new key           | `changing`, in the Snapshot that Update gave |
| a `set` from a read that has closed     | dropped                                      | as it was                                    |
| a defect, or a value its Schema refuses | `failed`, in the Work report and the console | as it was                                    |
| the Instance stops                      | closed, its finalizers run                   | gone with it                                 |

A value is compared with the one kept by Effect's `Equal`, so a read that
answers the same thing twice adds nothing. A part that is the same object as
before is not looked into: a read of a long list stays fast when it hands on
the items that did not change as they are. A read that answers at once, as one from a cache,
lands in the same drain as the Message that changed its key, and a View
draws once. `runtime.work()` lists each read by its entry's name and key,
waiting, running, finished or failed, as it lists a Worker.

## Every read starts again whenever the work starts

A subscription must be running to hear changes, so a read starts for every
entry's current key whenever the work does: a Runtime made from a
Snapshot, a `start()` after a `stop()`, a Fork, and a page hydrated in the
browser. A value already kept for that key stays `ready` meanwhile, and
a read that sets the same value again adds nothing, so a restart shows
nothing new until something differs.

## Replay and Time Travel

What `set` gives is a Data entry, not a Message: the Path it is for, the
entry's name, the key and the value, its Source the read, and its Time.
Playing it keeps the value and the key and runs no Update, so it Emits
nothing and is a Chain of its own. Replay and Seek give every value from
the Data entries and run no read, so a past Step shows what the app read
then. A Change lists each entry whose status or value differs, before and
after.

Saved, a value is its Schema's encoded side, in a log entry and in a
Snapshot alike. A Snapshot saved before Instances kept data is refused.

## At the build

Nothing reads at the build. Start never runs a Runtime, so every entry is
`initial` in the page it draws, and the browser's first drawing, from the
same Snapshot, matches it; the reads start once the Runtime runs. What a
build does give a page is its Route's Static Data, handed to its Actor as
Props: see [routing.md](routing.md#static-data).

## Data, a Worker, or a Replica read

- **`data`** for a value to show: a setting, a connection, a row a sync
  engine keeps.
- **A Replica Single** for an answer from a server that several Instances
  may share, that goes stale, or that a write makes old: `GetTask.data` in
  the Shape, `GetTask.read` in the Build, from `@kestack/replica-toolkit`.
- **A Worker** that Sends Messages, for events and work that are not a
  value: an upload's progress, a socket's messages, a timer.
- **An Operation** for code outside the tree to ask the Instance something,
  or to do something and wait for it: see the README.

A chatty read, one value a frame, is one Data entry a frame: it throttles
in its own `read`.
