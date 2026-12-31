# Mutations

`src/replica/write/` is how the app writes: `Replica.mutation` and
`Replica.transactions`. The words are in [usage.md](../usage.md) section 7;
this page says how they work. They are built on the `writes` operations
`replica.ts` hands them ([tables.md](tables.md#the-operations-tables-gives)):
`makeMutation({ command, writes })` and `makeTransactions({ command })`.
`write/` imports nothing from `tables/`.

This page is about a mutation without a `queue`. One that has it is saved on
disk and shown another way: [outbox.md](outbox.md).

## The parts

```text
src/replica/write/
├── mutation.ts      Replica.mutation: .args / .run / .retry / .dismiss / .transactions / .effect
├── attempt.ts       one attempt, and `optimistic`: apply in a TanStack DB transaction, run, then swap in the answer
├── handles.ts       the handles optimistic and commit get, and the refresh of touched sources
├── ledger.ts        Tx, and the ledger: the only code that reads or changes the list
├── transactions.ts  Replica.transactions: filters the ledger and dispatches retry and dismiss
└── outbox/          Replica.outbox: changes kept on disk until they are sent (outbox.md)
```

## The model

What a view shows is its saved rows with the changes on their way on top, in
the order they were made. Each mutation's changes are one TanStack DB
transaction, across every collection and single it touches: they are kept or
undone together, and apart from every other mutation's.

A transaction goes through two states, and the difference matters:

| State        | While                      | New rows from sync                           |
| ------------ | -------------------------- | -------------------------------------------- |
| `pending`    | the backend works (step 2) | show at once, under the changes on their way |
| `persisting` | the answer lands (step 3)  | wait, then show together with the answer     |

So a slow backend never stops a list from updating, and the answer replaces
the optimistic row in one step.

### Several mutations on one row

They run side by side; nothing puts them in order. The newest change is on
top, and TanStack DB keeps each change as a copy of the whole row, not only
of the fields it changed:

| Case                            | What the row shows                                                        |
| ------------------------------- | ------------------------------------------------------------------------- |
| both succeed                    | the later change, then what was saved                                     |
| the later one fails             | the earlier change again                                                  |
| the earlier one fails           | its value stays, inside the later one's copy, until that one ends         |
| the later one's answer is first | without `version`, the earlier change for a moment, then the later answer |
| sync brings another field of it | the new field once the change on its way ends                             |

An inserted row should have its final id, made by the app. When the backend
makes the id, a live list can bring the real row before the answer comes, and
both show until it does.

## One attempt

`run(args)` and `retry(id)` both run one attempt (`attempt.ts`). Each
definition in `requires` is first read from the context (`yield*` its
Service), so `optimistic` and `commit` get handles bound to this runtime.
Then three steps run, each with its own failure path:

1. **Optimistic application.** `optimistic(args, handles)` runs inside
   `optimistic` (`attempt.ts`): every write lands in one TanStack DB transaction,
   across every collection and single it touches, each row marked
   `$sync: pending`. If it throws, nothing is applied and the attempt fails.
2. **Backend outcome.** `run(args)` calls the backend while the
   transaction is `pending`. If it fails, the whole transaction, and no
   other, is rolled back: an updated row gets its old value, an inserted row
   goes, a deleted row comes back `synced`; the record becomes `failed`.
   If it succeeds, the record is removed from the ledger at once: the
   backend has the change, so it is never retryable from here on.
3. **Local reconciliation.** `commit(result, args, handles)` collects
   `insert`, `upsert`, `remove` and `refresh` calls, then runs them in order, with
   the transaction `persisting`. Each confirmed row is written to storage
   and pushed to the views before the optimistic layer drops, so no frame
   shows the old value. The handle made in step 1 is used again, so an
   answer knows when its write began: without a `version`, it is left out
   for a row that changed since (see [Versions](tables.md#versions)). When
   sync, and not a later answer, changed it to something else, the source is
   refreshed, because that row may be older than the answer.
   Without `commit`, every source `optimistic` wrote
   to is refreshed (`writes.at(source).refreshed`): the partitions that are syncing
   ask their tab to fetch again, and the attempt waits until each of them
   saved its result (or failed, paused or stopped; at most 30s). The
   optimistic layer is held until then, so an inserted row does not vanish
   and come back. A source no syncing partition reads is not waited for.
   If that refresh fails, the optimistic layer still drops and the saved
   rows show as before the change, so a mutation whose answer says what
   changed should `commit` it.

Anything that goes wrong in step 3, a thrown `commit`, a failed write or a
defect such as a row its Schema cannot encode, falls back to refreshing the
touched sources, waited for as above. The attempt still succeeds with the
backend's result.

### Interruption

Interrupting the caller interrupts `run`, then rolls the transaction back
before the interruption finishes. Interrupted in step 3, the optimistic
layer drops and the saved rows show. Interrupted before the backend succeeded, the record is kept as
`failed` with `ReplicaMutationError { message: 'interrupted' }`; after, it
is already gone, as in step 2.

### Handles

| Required     | In `optimistic`                                                   | In `commit`                                                                                         |
| ------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| a Collection | `.at(keys)`: `insert(row)`, `update(id, d => …)`, `delete(id)`    | `.at(keys)`: `insert(rows)`, `upsert(rows)`, `remove(ids)`, `refresh()`; `.group(sel)`: `refresh()` |
| a Single     | `.at(keys & args)`: `insert(value)`, `update(d => …)`, `delete()` | `.at(keys & args)`: `upsert(value)`, `remove()`, `refresh()`; `.group(sel)`: `refresh()`            |

A Single's handle takes no id: its args are its key. `update` and `delete`
do nothing when the row is not loaded in that view. Optimistic writes go
through `.at` only: a write on a `.group` view would show only in that
view (see the known limits in [tables.md](tables.md)).

## Errors

A failed transaction keeps `error: E | ReplicaMutationError`:

- `E`, when `run` failed with a value the mutation's `error` Schema holds;
- `ReplicaMutationError { message }` for anything else: a defect, an
  interruption, args that do not match their Schema, or any error of a
  mutation with no `error` Schema.

`effect.run` fails with the same type, so `failed` in
`run(args, { done, failed })` gets it too.

## The ledger

Every `pending` and `failed` record lives in the ledger (`ledger.ts`), one
list per runtime, kept in
`ReplicaStorage.local('@kestack/replica-toolkit/transactions')`. Several
runtimes on `ReplicaMemory.shared()` keep separate ledgers. Only the ledger
reads or changes the list and its listeners: `Replica.transactions` and a
mutation's `.transactions` read it through `Ledger.snapshot` and
`Ledger.stream`, keeping their own tags.

| Event                         | Record                                                     |
| ----------------------------- | ---------------------------------------------------------- |
| `run(args)` starts            | added `pending`, `attempts: 1`, `createdAt` from the Clock |
| the backend succeeds          | removed                                                    |
| the attempt fails before that | `failed`, with its `error`                                 |
| `retry(id)` of a failed one   | `pending`, `attempts + 1`, `error: null`, same `args`      |
| `dismiss(id)` of a failed one | removed                                                    |

`retry` and `dismiss` name an owner: a mutation owns its own tag, a
`Replica.transactions` list the tags of its mutations. The ledger checks
owner, id and `failed` status together, in the same step that changes the
record, so a retry or dismiss through a mutation that does not own the
record changes nothing.

`retry` of an id that is not a failed record of its owner fails with
`ReplicaMutationError` (`no failed transaction <id>`); `dismiss` of one does
nothing. `args` are decoded with the args Schema first, so a Kabuki Message
passed as args keeps only its fields, not its `_tag`.

### Not shared across tabs

The ledger is not broadcast. A pending record stands for an optimistic
layer held in one tab's memory, and its `run` runs in that tab: another tab
can neither see that layer nor retry it, and a record would stay `pending`
there forever if its tab closed. Each tab shows its own.

The changes of a mutation with a `queue` are not in the ledger. They are on
disk and every tab lists them: see [outbox.md](outbox.md). `Ledger.snapshot`
and `Ledger.stream` give both, by `createdAt`.

## Kabuki

- `X.args` is the args Schema, a Message case as it is.
- `X.run(args)` is a `ReplicaCommand`: it ends with no Message, and a
  failure is logged. `X.run(args, { done, failed })` ends with what `done`
  or `failed` returns; leave one out and that outcome ends with no Message.
- `X.retry(id)`, `X.dismiss(id)` and the same on a `Replica.transactions`
  list are Commands.
- `X.transactions.data` is `{ schema, initial: [] }`, the schema an Array of
  the union of each mutation's Tx; `.read()` follows the list.
- `.effect.stream` and `.effect.snapshot` are the list as a Stream and its
  value now; `.effect.run / retry / dismiss` are the Effects behind the
  Commands.
- `services` lists every required definition's services and
  `ReplicaStorage`, for `Replica.requires`. What `run` needs (an API
  client) is not listed: the Actor names it in its own `requires`.
