# An Actor reads data from outside, as declarative Workers

**Status:** proposed

An Actor shows values it does not own: whether the browser is online, a row a server holds, the rows a sync engine keeps. Today each one is a Worker the author writes by hand: it reads the value, Sends a Message with it, and an Update copies it into the Model, with a Loading and a Failed State around it. Every such value costs a Worker, two or three Messages, two or three Updates and a Model field, and Connect's to-dos, Replica's Query actor and the Router's page data each write the same plumbing again. So an Actor gains a fourth kind of data beside its Model, State and Props: **`data`**, values it reads from outside, declared once, with no Messages to write.

**`data` is a Worker the Runtime owns.** The Shape says what each entry holds: its Schema, and optionally the value it holds before anything arrived, its `initial`. The Build says how to read it: `args`, worked out from the Instance's Model, State and Props, and `read`, a scoped Effect handed the args and `set`. A one-shot read calls `set` once; one that follows a value calls it each time the value changes and never ends. Reading never runs in an Update: Updates stay pure.

```ts
// Shape
export const TaskPanel = Actor.define('TaskPanel', {
  input: Schema.Struct({ taskId: Schema.String }),
  model: { taskId: Schema.String },
  data: {
    online: { schema: Schema.Boolean, initial: true },
    task: { schema: Task }, // null until it arrives
  },
});

// Build
export const TaskPanelLive = TaskPanel.build({
  init: ({ taskId }) => ({ model: { taskId } }),
  data: {
    online: {
      read: ({ set }) => Stream.runForEach(Connectivity.changes, set),
    },
    task: {
      args: ({ model }) => ({ id: model.taskId }),
      read: ({ args, set }) => Effect.flatMap(Tasks.get(args.id), set),
    },
  },
});
```

**Each entry is read as `{ status, value }`, worked out, never kept.** The Snapshot keeps, per entry, only the last value set and the key it was set for, the args' canonical JSON. Everything else follows from comparing that key with the key the Instance's data gives now:

| Kept                     | `status`   | `value`                              |
| ------------------------ | ---------- | ------------------------------------ |
| nothing yet              | `initial`  | the Shape's `initial`, or `null`     |
| a value for another key  | `changing` | that value: the previous key's, kept |
| a value for the same key | `ready`    | it                                   |

So an Update that changes `model.taskId` makes `data.task` `changing` in the very Snapshot it gives, with no entry of its own, and a View can dim the old task, show a spinner or hide it. The type says it: `DataEntry<A, I>` is `{ status: 'initial'; value: I } | { status: 'changing' | 'ready'; value: A }`, `I` being `null` unless the Shape gives `initial`. Views, Updates, Workers' and Children's Conditions, Queries, `try` and `until` all read `data` beside `model`, `state` and `props`. `args` reads the Model, State and Props only, never `data`, so a read never waits on another.

**What `set` gives is a History entry, not a Message.** A **Data entry** is `{ to, data: { name, key, value }, from: { kind: 'data', instance, name }, at }`: Replay needs the name, the key and the value, and the Source says who set it ([ADR 0023](0023-a-log-entry-is-what-replay-needs-and-who-sent-it.md)). Playing it sets the entry's value and key and runs no Update, so it Emits nothing and starts a Chain of one. The value is checked against the entry's Schema when it is set, and kept as its encoded side, as every value in a Snapshot is. A value equal to the one kept for the same key, by its encoded JSON, makes no entry, so a read that answers the same thing twice adds nothing.

**The Runtime follows `data` as it follows Workers.** After every entry it plays, for each Instance, it works out each entry's key: a key that stayed leaves its read alone; a key that changed closes the old read's Scope and starts a read for the new one; an Instance that is gone closes every read it had. A `set` from a read whose Scope closed is dropped, so an answer for an old key never lands. A read waits for the Capabilities above it as a Worker does, and a defect in one is reported as a Worker's is, in the Work report and the console, its value left as it was. A read with the Mailbox busy waits its turn, so a read that answers at once, as one from a cache does, lands in the same drain and the View draws once.

**Every read starts again whenever the work starts.** A Runtime made from a Snapshot, one started after a stop, a Fork and a page hydrated in the browser all start a read for every entry's current key, since a subscription must be running to hear changes. A value already kept for that key stays `ready` meanwhile, so a restart shows nothing new until a read sets something different. Replay and Seek run nothing: the Data entries give every value.

**Nothing reads on a server.** Start never runs a Runtime ([ADR 0048](0048-the-runtime-is-a-snapshot-kept-alive.md)), so every entry is `initial` in the page it draws, and the browser's first drawing, from the same Snapshot, matches it. A value only a server can give is a Page's Loader ([ADR 0055](0055-a-page-loader-is-a-query.md)), which Start fills in before it draws.

## Considered Options

- **Reading inside the Update, in the same entry as the Message**: rejected. An Update would call a Capability, so it is no longer pure, Replay needs the Capability, and a read that takes time, as every Effect may, blocks the Mailbox.
- **A value before the first one as `undefined`, or required**: `null` by default, `initial` optional. Required would force a made-up value on every entry; `undefined` reads as a missing field.
- **Resetting to `initial` when the key changes**: rejected. The previous value is lost for good, while `changing` keeps it and lets the View hide it.
- **A Stream as well as an Effect**: rejected. One rule, `read` with `set`, covers both, as `send` does for a Worker.
- **Keeping `status` in the Snapshot**: rejected. It follows from the keys; kept, it is the same truth twice and needs its own entries.
- **`data` in the Shape whole, reads included**: rejected. A Shape holds Schemas and imports only what describes; how to read is behaviour, as `init` and Workers are. The Shape keeps the Schema and `initial`, which fix every type.
- **`args` reading other `data`**, for a read that needs another's answer: left out. It orders reads and can loop. A Child that is handed the first value as Props does it today.

## Consequences

- `Data<Model, State, Props>`, the type an Instance's data was, is renamed `Held`, and gains `data`; `DataOf` is renamed `InstanceOf`. "Data" names this field alone.
- A History entry is a Message entry or a Data entry. Every tool that reads a History, the DevTools first, shows Data entries, and a saved History from before this change is refused.
- A chatty read, one value a frame, is one entry a frame. It throttles in its own `read`.
- The Work report lists each read as it lists a Worker, by entry name and key.
- Writing the read by hand stays possible: a Worker that Sends Messages into the Model is still right for events and work that are not a value to show.
