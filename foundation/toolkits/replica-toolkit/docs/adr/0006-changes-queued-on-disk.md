# Changes queued on disk are laid over the saved rows

A mutation with a `queue` works offline. Its args are saved in a table of
their own, `$outbox`, and sent to the backend one at a time per line, in the
order they were made, over reloads and tabs. How it works is in
[outbox.md](../outbox.md).

## Decisions

- **The args are saved, not the rows.** What a view shows is worked out from
  `optimistic(args)` over the rows of now, each time either changes. So a
  change survives a reload, rows that arrive later, and a new row Schema.
- **`queue` is a function of the args that names a line.** It is the only
  option. A line sends in order; lines do not wait for each other.
- **`run` ends when the change is saved.** The backend may answer days later,
  in another tab. What became of a change is in `.transactions`.
- **Sent at least once, with one id.** A tab can close after the backend took
  a change and before it could write that down. No client can close that gap,
  so `run` gets an `id` the backend can use to ignore a change it has.
- **Only `ReplicaOffline` is sent again.** Any other error needs a person: the
  change becomes `failed` and its line goes on.
- **A Web Lock per line, no leader.** As with partitions (ADR 0003, carried
  over by 0005).
- **The shape of `$outbox` never changes.** Storage deletes other shapes of a
  table, which is right for a copy of backend data and wrong here: these
  changes exist nowhere else. New fields must be optional.
- **There is one way to send: from disk.** When the disk cannot keep a change,
  `run` fails. Sending it straight away would let it overtake one saved before.
- **`retry` takes no new args.** A corrected change is a new one: `dismiss` the
  failed one and `run` again.

## Two ways to show a change

A mutation without `queue` still uses a TanStack DB transaction, as before. Its
change lives as long as its `run`, in one tab. Moving it to the new way would
change how a delta such as `balance += 10` behaves while its answer lands, for
nothing an app asked for. When the two meet on one row, the transaction's copy
is on top.

## Considered

- **`@tanstack/offline-transactions`**: rejected. It has one line for the
  whole app, deletes a change that fails, saves whole rows, lets only the
  leading tab save, and brings its own storage. Its stable id per change and
  its retry at once when online again are used here.
- **Rebuilding a TanStack DB transaction per change after a reload**:
  rejected. It is lost when applied before its row is loaded, and again when a
  table leaves memory.
- **Removing a cleared Group's changes**: rejected for now. A change can touch
  several Groups, so the app says which to drop with `dismiss`.
