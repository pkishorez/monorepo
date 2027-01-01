# The outbox

`src/replica/write/outbox/` keeps the changes of mutations that have a
`queue`. The words are in [usage.md](../usage.md) section 7, and why it is
built this way is in
[ADR 0006](adr/0006-changes-queued-on-disk.md).

```text
src/replica/write/outbox/
├── outbox.ts    Replica.outbox: add, retry, dismiss, list, and what is shown
├── records.ts   the `$outbox` table: every step reads the disk first, under a lock
└── sender.ts    sends one line at a time, waits, and tidies up after a crash
src/replica/tables/unsent.ts   lays the changes over the saved rows
```

## A change, step by step

| Saved as  | Means                                                                                                             | Next                                      |
| --------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `queued`  | waits for its turn, or for the backend                                                                            | `pending`                                 |
| `pending` | is being sent                                                                                                     | `landed`, `failed`, `queued`              |
| `landed`  | the backend has it: the tab that sent it saves the answer with `commit`, and every other tab reads its rows again | removed                                   |
| `failed`  | the backend refused it; not shown on the rows                                                                     | `queued` by `retry`, removed by `dismiss` |

A `landed` change is never sent again and is not listed.
`unreadable` is never saved: it is what a change is listed as when its args no
longer fit the mutation's `args`.

One tab sends a line, under the lock `$outbox/line/<queue>`. So when a tab gets
that lock and finds a change `pending`, the tab that was sending it is gone.

A line that is offline waits 1 second, then twice as long each time, up to 30
seconds (`RetryAfter`). It tries at once when the device comes online, when
the page is seen again, and when any tab adds or retries a change.

## What can go wrong

### Handled

| What                                                          | What happens                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| the page reloads, or the tab closes                           | the change is on disk: it shows again and is sent                                           |
| the tab closes while sending                                  | sent again, with the same `id`                                                              |
| the tab closes after the backend answered                     | not sent again; every tab reads the rows again                                              |
| the backend cannot be reached                                 | stays `queued`, and its line waits                                                          |
| the browser says online and is not                            | not trusted: only `run` decides                                                             |
| the backend refuses it                                        | undone on the rows, kept as `failed`, and the line goes on                                  |
| `run` throws                                                  | the same                                                                                    |
| its error cannot be saved or encoded                          | `failed` with a plain error, so its line is not blocked                                     |
| what became of a change cannot be saved                       | it is not sent again: its line waits until the disk can keep it                             |
| a create and a rename of one row                              | one line, so they arrive in order                                                           |
| one line is stuck                                             | other lines go on                                                                           |
| two tabs are open                                             | one sends, both show it, and either can retry or dismiss it                                 |
| the sending tab closes                                        | another tab takes the line over                                                             |
| two tabs save at once                                         | both are kept: every step reads the disk first, under one lock                              |
| one tab has not heard of what another saved                   | its change still comes after: the order is given from the disk, under the same lock         |
| messages between tabs come late                               | the disk is read again, so an old message changes nothing                                   |
| the rows load after the change                                | the change is laid over them when they come                                                 |
| sync brings a newer row                                       | the change is laid over the newer row                                                       |
| a table leaves memory                                         | the change shows again when the table is read, and leaves a group view when it is dismissed |
| one of several changes is undone                              | only that one comes off                                                                     |
| a person corrects a failed change                             | `dismiss` it and `run` a new one                                                            |
| `dismiss` while it is being sent                              | does nothing: the backend may already have it                                               |
| `args` get a field with a default                             | the saved args are read with it                                                             |
| args or an error are not JSON, such as a `Date` or a `BigInt` | they are saved as JSON, and read back as they were                                          |
| `args` change and cannot be read                              | `unreadable`: kept, not sent, and dropped by `dismiss`                                      |
| the row Schema changes                                        | nothing is lost: rows are not saved with the change                                         |
| this version of the app does not have the mutation            | left on disk, untouched                                                                     |
| the disk is full or blocked                                   | `run` fails and says why, the change is undone, and nothing is sent                         |
| the disk fails when it is opened or first read                | opened again after a wait                                                                   |
| `optimistic` or `queue` throws                                | `run` fails, and nothing is saved                                                           |
| `optimistic` throws later, on a changed row                   | the row shows as it is saved                                                                |
| `commit` throws                                               | every tab reads its rows again; it is not sent again                                        |
| the mutation is not in `Replica.outbox`                       | `run` fails and says so                                                                     |
| everything is cleared while a change is being saved           | `run` fails, and the change is not kept                                                     |
| everything is cleared, as at sign-out, even during a send     | the changes go too, and a late answer puts nothing back                                     |

### For the app to do

| What                                                         | What to do                                                                                                                                                                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the backend gets a change twice                              | ignore an `id` it has seen, or make the call safe to repeat                                                                                                                                              |
| `optimistic` runs over a row that already has the change     | make it safe: set a value, or take out the item with that id before adding it. `count += 1` shows one too many for a moment                                                                              |
| `run` never answers                                          | give it a timeout that fails with `ReplicaOffline`; its line waits until it ends                                                                                                                         |
| one account signs out and another signs in                   | clearing a Group does not drop its changes: name the account in `queue` and run `Replica.keepLines` with the ones to keep, put the account in `args`, and have `run` use that account's session, or fail |
| args hold a secret                                           | do not put it there, as args are saved on disk: read it in `run`                                                                                                                                         |
| a later change needs one that failed                         | it is sent anyway, and the backend must refuse it                                                                                                                                                        |
| a change is removed by the browser with the rest of the site | ask for persistent storage if that matters                                                                                                                                                               |

### Known limits

- A list that never loaded, with nothing saved, stays `Pending`, so a queued
  insert does not show in it until it loads once.
- While the answer of a mutation without `queue` lands on a view, a queued
  change made then shows when it has landed: at most 30 seconds, and only
  that long when it has no `commit`.
- Without a `commit` that saves the row, another tab can show it as it was for a
  moment while it reads it again.
- While the disk cannot be opened, no change can be made, also when the backend
  can be reached.
- Changes are not sent while no tab is open.
- An old version of the app that does not have a mutation leaves its change where
  it is, and sends the ones after it in the line. Waiting for it could hold the
  line for ever.
