# `@kestack/replica-toolkit` — Usage Specification

> **Status:** design locked for Phases 1–3 (storage, groups, collections,
> singles, queries, mutations, transactions, multi-tab) and Phase 4 (the
> outbox). A Single takes the place of Kabuki's old Query cache.

`@kestack/replica-toolkit` keeps a copy of backend data in the browser, on
**TanStack DB** and **Effect**, for **Kabuki** apps.

- **Kabuki first.** The package depends on `@kestack/kabuki`. Every read is a
  ready Kabuki `data` entry, every action is a Kabuki `Command`, and every
  mutation's `args` is a ready Kabuki Message case. There is no `/kabuki`
  door: the main door already speaks Kabuki.
- **Two kinds of data, one engine.** A **Collection** holds many rows (a list
  of tasks). A **Single** holds one value per key (a profile, a billing
  summary for a month, any plain API call). Both are TanStack DB collections
  underneath, so they share storage, groups, queries, joins, mutations,
  multi-tab sync and cleanup.
- **Disposable local cache.** Any `Effect.Schema` works. A changed Schema
  starts an empty copy of that collection and syncs again. The old copy is
  deleted once no tab has it open, so a tab still on the old build keeps
  working.
- **Any backend.** HTTP, WebSocket, RPC or Connect. `std-toolkit` entities
  plug in through an optional adapter.

---

## The rule every name follows

| You write             | You get                                 | Used in                    |
| --------------------- | --------------------------------------- | -------------------------- |
| `X.data`              | `{ schema, initial }`                   | Shape `data`               |
| `X.read(argsFn)`      | `{ args, read }`                        | Build `data`               |
| `X.args`              | `Schema.Struct`                         | Shape `message`, `Command` |
| `X.<verb>(args)`      | a Kabuki `Command`                      | an Update's `command`      |
| `X.effect.<verb>(…)`  | the plain `Effect` / `Stream` behind it | Workers, Operations, tests |
| `Replica.requires(…)` | the Services those definitions need     | Shape `requires`           |

Verbs are the same everywhere: `refresh`, `loadOlder`, `prefetch`, `run`,
`retry`, `dismiss`, `keep`, `clear`, `upsert`, `update`, `remove`, `set`.

A thing with no args, such as `Replica.transactions`, a preference or `inspect`, reads
with `X.read()`: there is no args function to give.

---

## Doors

```text
@kestack/replica-toolkit              # Replica, Sync, Partition, ReplicaStorage, types
@kestack/replica-toolkit/opfs         # OPFS SQLite storage (iOS-safe)
@kestack/replica-toolkit/idb          # IndexedDB storage
@kestack/replica-toolkit/memory       # in-memory storage (tests, stories)
@kestack/replica-toolkit/std-toolkit  # stdEntity / stdSingle / stdRow adapters for ESchema envelopes
```

---

## 1. Storage

Chosen once at boot, with a `prefix`. Definitions never name it, so real,
fake, dev and test modes run the same code on separate storage.

```ts
import SQLiteWorker from '@kestack/std-toolkit/sqlite/opfs/worker?worker&inline';
import { OpfsSQLite } from '@kestack/std-toolkit/sqlite/opfs';
import { ReplicaOpfs } from '@kestack/replica-toolkit/opfs';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';

export const pool = OpfsSQLite.pool({
  name: 'connect',
  worker: (options) => new SQLiteWorker(options),
});

export const realStorage = ReplicaOpfs.layer({ prefix: 'connect', pool });
export const fakeStorage = ReplicaIdb.layer({ prefix: 'connect-fake' });
export const testStorage = ReplicaMemory.layer();
```

`ReplicaOpfs.layer` keeps one SQLite file per prefix in a `pool` from
std-toolkit's `OpfsSQLite.pool({ name, worker })`; one pool may serve many
prefixes. Multi-tab sync is on by default in `opfs` and `idb` (see section
8); pass `multiTab: false` to turn it off.

---

## 2. Groups — who owns the data

Define the ownership tree once. Groups import no collections.

```ts
// replica/groups.ts
export const RootGroup = Replica.root(); // <prefix>/
export const AccountGroup = RootGroup.child('account'); // <prefix>/account/<account>/
export const ComputerGroup = AccountGroup.child('computer'); // …/computer/<computer>/
```

Which group owns a collection? Ask: _"When X goes away, should this go too?"_

```text
<prefix>/
├── accounts                 # RootGroup
└── account/acct-1/
    ├── computers            # AccountGroup
    ├── profile              # AccountGroup (a Single)
    └── computer/mac-1/
        └── todos            # ComputerGroup
```

Clearing a group removes everything beneath it, on disk, in memory and in
every tab:

```ts
// In an Update — Commands:
{
  command: AccountGroup.keep(signedInIds);
} // drops every other account's subtree
{
  command: ComputerGroup.keep({ account }, liveIds);
}
{
  command: AccountGroup.clear({ account: loggedOutId });
}
{
  command: RootGroup.clear();
}

// In a Worker or test — Effects:
yield * AccountGroup.effect.keep(signedInIds);
```

Nothing goes by itself, so say what does:

| The data belongs to…                     | Do this                                                |
| ---------------------------------------- | ------------------------------------------------------ |
| nobody: it is public                     | keep it under `RootGroup`                              |
| one person                               | a Group keyed by their id; `clear` it when they leave  |
| several accounts, each available offline | a Group keyed by account; `keep` the signed-in ids     |
| a shared device                          | pick `ReplicaMemory` at boot: nothing reaches the disk |

Keep the id in the Group even when signing out clears it: if that never runs,
the next person still cannot see the last one's rows.

A plugin package takes a group as an argument instead of importing the app's:

```ts
export const makeTodos = <G extends Replica.AnyGroup>(
  group: G,
  fetch: FetchTodos<G>,
) =>
  Replica.collection('todos', {
    group,
    schema: TodoRow,
    id: 'id',
    sync: (keys) => Sync.snapshot({ fetch: () => fetch(keys) }),
  });
```

---

## 3. Collections — many rows

A Collection is an Effect Service with a `.layer`. Its `R` comes from `sync`
and `gate`.

```ts
// Local only (no backend)
export const Accounts = Replica.collection('accounts', {
  schema: AccountRow,
  id: 'id',
});

// Whole list, diffed each time
export const Computers = Replica.collection('computers', {
  group: AccountGroup,
  schema: ComputerRow,
  id: 'id',
  sync: ({ account }) =>
    Sync.snapshot({
      fetch: () => Effect.flatMap(AppApi, (api) => api.listComputers(account)),
      pollEvery: '15 seconds',
    }),
});

// Incremental, newest first, with paging back
export const Activity = Replica.collection('activity', {
  group: AccountGroup,
  schema: ActivityRow,
  id: 'id',
  version: (row) => row.updatedAt,
  deleted: (row) => row.deletedAt !== null,
  sync: ({ account }) =>
    Sync.newToOld({
      fetchOlder: ({ before }) =>
        Effect.flatMap(AppApi, (api) => api.activityOlder({ account, before })),
      fetchNewer: ({ after }) =>
        Effect.flatMap(AppApi, (api) => api.activityNewer({ account, after })),
      pollEvery: '15 seconds',
      initialPages: 2, // read without being asked; Infinity reads everything
    }),
});
```

| Strategy        | Keeps on disk                  | While someone reads it                                        |
| --------------- | ------------------------------ | ------------------------------------------------------------- |
| `Sync.oldToNew` | `{ cursor }`                   | catches up, then polls (or `subscribe`)                       |
| `Sync.newToOld` | `{ stretches, reachedOldest }` | newest page first, keeps the top fresh, waits for `loadOlder` |
| `Sync.snapshot` | nothing but the rows           | reads the whole list, writes only what changed                |

`after` and `before` name the last row already read. Answer only what is
strictly beyond it: filter with `>` and `<`, never `>=` and `<=`. A backend
that includes it still works, since paging stops once the cursor stops moving,
but it sends its last page twice. Both are `null` the first time.

A backend must give versions in the order its writes become readable. A
write that shows up later with an older version is behind the cursor, and is
never read.

A backend that pushes the whole list needs no `fetch`:

```ts
sync: ({ account }) =>
  Sync.snapshot({
    subscribe: () =>
      Stream.unwrap(Effect.map(AppApi, (api) => api.computers(account))),
  }),
```

The stream is opened once. Its first list is the catch-up: until then the
read is `Pending`, or shows what was saved, `fetching`. A stream that fails,
or ends before its first list, is a failure and backs off; one that ends
later is opened again after `RetryAfter`. `refresh` opens it again.

`Sync.oldToNew` needs no `fetch` either, when the backend's `subscribe`
begins with every row after `after`, as one batch, empty when there is none:
that batch is the catch-up.

A list of `Sync.snapshot` says everything its partition holds: a row kept here that is not in
the next list leaves, also one a mutation's `commit` or `upsert` put there.

With `Sync.newToOld`, an older page of `initialPages` that fails is logged
and tried again by itself, so new rows keep coming. One asked for with
`loadOlder` makes the read a `Failure`.

A second tab reads the rows the first tab keeps fresh. When what is saved is
stale to it, the tab that syncs fetches again, or, on a live `subscribe`,
says the rows are as fresh as they get.

`RetryAfter` is how long the first retry waits, 1 second unless the app's
Layer says; each failure after doubles it, up to 30 seconds:

```ts
const layer = Computers.layer.pipe(
  Layer.provide(Layer.succeed(RetryAfter, Duration.millis(10))),
);
```

### Partitions — slices of a large collection

Listed most specific first. Each `Partition.by` gets a native index.

```ts
export const Tasks = Replica.collection('tasks', {
  group: AccountGroup,
  schema: TaskRow,
  id: 'taskId',
  version: (row) => row.updatedAt,
  partitions: [
    Partition.by(['projectId'], ({ account, projectId }) =>
      Sync.newToOld({/* … */}),
    ),
    Partition.by(['assigneeId'], ({ account, assigneeId }) =>
      Sync.oldToNew({/* … */}),
    ),
    Partition.all(({ account }) => Sync.oldToNew({/* … */})), // omit to fail loudly on broad queries
  ],
});
```

| Query `where`                                  | Partition used                         |
| ---------------------------------------------- | -------------------------------------- |
| `eq(projectId, 'p1')`                          | #1                                     |
| `and(eq(projectId,'p1'), eq(assigneeId,'u1'))` | #1 (first match wins)                  |
| `inArray(projectId, ['p1','p2'])`              | #1 for each                            |
| `or(eq(projectId,'p1'), eq(assigneeId,'u1'))`  | #1 ∪ #2                                |
| no `where`                                     | `all`, or fails unless `.cachedOnly()` |

### Gate — pause while a source is offline

```ts
gate: ({ account, computer }) => Stream.unwrap(Effect.map(AppApi, (api) => api.isComputerOnline(account, computer))),
```

A Single takes a `gate` too. While it is closed the tab lets the partition's
lock go, so another tab whose gate is open syncs instead.

When `sync` uses no keys (`sync: () => …`), the strategy's row type is not
inferred from the schema: write `Sync.oldToNew<Row>(…)`.

### std-toolkit entities

```ts
export const Wallets = Replica.collection('wallets', {
  group: AccountGroup,
  ...stdEntity(WalletESchema), // schema, id, version (_u), deleted (_d)
  sync: ({ account }) =>
    Sync.oldToNew({
      fetch: ({ after }) =>
        Effect.map(api.walletsAfter(account, after?._u), (page) =>
          page.map(stdRow),
        ),
    }),
});
```

A row is the entity's value with `_u` and `_d` beside its fields, so
`where`, partitions and `orderBy` read plain fields. A std-toolkit backend
sends envelopes (`{ value, meta }`); `stdRow` turns each into a row. On disk
a row is kept as its envelope, written by the ESchema, so a row saved at an
older version reads forward through the ESchema's migrations instead of
being wiped.

Decode what the backend sends before `stdRow`, as an RPC that returns
`WalletESchema.entity` does. A row the app is too old to read is never shown:

- In an answer, it fails the whole answer. The saved rows stay, the read is a
  `Failure` with them as its `value`, and the sync backs off until it can be
  read. Asking for the newest build is the app's job, not this package's.
- On disk, or written by a newer tab, it alone is left out. The place a newer
  app had read to is not used: the sync starts from the beginning.
- The older tab keeps the partition's lock while it backs off, so a newer
  tab waits behind it until the older one reloads or closes.

---

## 4. Singles — one value per key

Any API that answers with one value. A Single is a TanStack DB collection
with one row per key, so everything else in this document works on it.

```ts
// One value per account
export const CurrentProfile = Replica.single('profile', {
  group: AccountGroup,
  schema: Profile,
  fetch: ({ account }) => Effect.flatMap(AppApi, (api) => api.profile(account)),
  staleTime: '5 minutes',
  refetchOnFocus: true,
});

// One value per account and month
export const BillingSummary = Replica.single('billing-summary', {
  group: AccountGroup,
  args: Schema.Struct({ month: Schema.String }),
  schema: Billing,
  fetch: ({ account, month }) =>
    Effect.flatMap(BillingApi, (api) => api.summary(account, month)),
  staleTime: '1 minute',
});

// Short-lived, memory only
export const Search = Replica.single('search', {
  args: Schema.Struct({ q: Schema.String }),
  schema: SearchResults,
  fetch: ({ q }) => Effect.flatMap(AppApi, (api) => api.search(q)),
  persist: false,
  gcTime: '30 seconds',
});

// A std-toolkit SingleEntity: schema and version (_u)
export const Settings = Replica.single('settings', {
  group: AccountGroup,
  ...stdSingle(SettingsESchema),
  fetch: ({ account }) =>
    Effect.map(
      Effect.flatMap(AppApi, (api) => api.settings(account)),
      stdRow,
    ),
});
```

| Option           | Meaning                                                             |
| ---------------- | ------------------------------------------------------------------- |
| `fetch` / `sync` | `fetch` for a plain call; `sync` when the backend streams versions  |
| `staleTime`      | skip the fetch if the saved value is younger; survives reloads      |
| `gcTime`         | how long memory keeps it after the last reader leaves (TanStack DB) |
| `refetchOnFocus` | fetch again when the tab comes back, if stale                       |
| `persist`        | `false` keeps it in memory only                                     |
| `pollEvery`      | fetch again on this interval while something reads it               |
| `gate`           | pause while its source is offline, as a Collection's does           |
| `error`          | optional Schema for the error, so it can be saved in a Snapshot     |

A Single's value must be an object: its row is the value's fields.

A Single needs no `Replica.query` to be read: it has `.data` and `.read`
itself (section 6).

### Preferences — one value a person chose, on this device

A choice such as a switch in Settings belongs to the device and has no
backend. `Replica.preference` keeps one, by its name:

```ts
export const Haptics = Replica.preference('haptics', {
  schema: Schema.Boolean,
  default: true,
});
```

A read gives the plain value, never a `ReplicaResult`: the default until it
is set, and the default when what is kept no longer fits the Schema. That
old value stays on disk until the next `set` writes over it.

```ts
data: {
  haptics: Haptics.data;
} // Shape
data: {
  haptics: Haptics.read();
} // Build
{
  command: Haptics.set(false);
} // in an Update

Haptics.effect.stream; // the value now, then each change
Haptics.effect.snapshot; // the value once
Haptics.effect.set(false);
```

To change what a preference holds and keep what people chose, make it a
`ValueESchema` from `@kestack/std-toolkit/eschema` and pass its
`.build().schema`: an older value is upgraded as it is read.

Preferences belong to no Group, so clearing an account leaves them, and
every one shares a single Layer.

---

## 5. Queries — read, filter, join

A Query is a named TanStack DB live query over collections and singles.

```ts
export const ProjectTasks = Replica.query('ProjectTasks', {
  requires: { tasks: Tasks },
  args: Schema.Struct({ account: Schema.String, projectId: Schema.String }),
  query:
    ({ account, projectId }, { tasks }) =>
    (q) =>
      q
        .from({ task: tasks.at({ account }) })
        .where(({ task }) => eq(task.projectId, projectId))
        .orderBy(({ task }) => task.updatedAt, 'desc'),
});

// Many computers at once (zoomed out), joined
export const AccountTodos = Replica.query('AccountTodos', {
  requires: { computers: Computers, todos: Todos },
  args: Schema.Struct({ account: Schema.String }),
  query:
    ({ account }, { computers, todos }) =>
    (q) =>
      q
        .from({ todo: todos.group({ account }) })
        .join({ computer: computers.at({ account }) }, ({ todo, computer }) =>
          eq(todo.$computer, computer.id),
        )
        .where(({ todo }) => eq(todo.done, false)),
});

// Singles joined into one value, on the group key they share
export const Dashboard = Replica.query('Dashboard', {
  requires: { profile: CurrentProfile, billing: BillingSummary },
  args: Schema.Struct({ account: Schema.String, month: Schema.String }),
  query:
    ({ account, month }, { profile, billing }) =>
    (q) =>
      q
        .from({ p: profile.at({ account }) })
        .leftJoin({ b: billing.at({ account, month }) }, ({ p, b }) =>
          eq(p.$account, b.$account),
        )
        .select(({ p, b }) => ({ name: p.name, plan: b?.plan }))
        .findOne(),
});

// Never touches the network
export const SearchCachedTasks = Replica.query('SearchCachedTasks', {
  requires: { tasks: Tasks },
  args: Schema.Struct({ account: Schema.String, term: Schema.String }),
  query:
    ({ account, term }, { tasks }) =>
    (q) =>
      q
        .from({ task: tasks.at({ account }).cachedOnly() })
        .where(({ task }) => ilike(task.title, `%${term}%`)),
});
```

| Accessor                                   | Opens and syncs                                    |
| ------------------------------------------ | -------------------------------------------------- |
| `todos.at({ account, computer })`          | that one computer                                  |
| `todos.group({ account })`                 | every active computer of the account (`$computer`) |
| `todos.group({ account, computer: [..] })` | the listed computers                               |
| `todos.group()`                            | every account × computer                           |

A join is an equality, as TanStack DB requires. Two Singles, or a Single and
the rows of the same Group, join on the group key every row carries:
`eq(p.$account, b.$account)`.

Joining a parameterised Single across many rows never fires one request per
row: its args must be pinned, or the source is `.cachedOnly()`.

A `.group(...)` source lists the tables on disk when it is read; a table
created later shows once something in this runtime opens it.

---

## 6. Reading in an Actor

Queries and Singles read the same way.

```ts
// Shape
data: {
  tasks:   ProjectTasks.data,     // { schema: ReplicaResult<Row[]>, initial: Pending }
  profile: CurrentProfile.data,
},

// Build
data: {
  tasks:   ProjectTasks.read(({ model }) => ({ account: model.account, projectId: model.projectId })),
  profile: CurrentProfile.read(({ model }) => ({ account: model.account })),
},

// Update
on: {
  Refresh:  (_, { model }) => ({ command: ProjectTasks.refresh({ account: model.account, projectId: model.projectId }) }),
  LoadMore: (_, { model }) => ({ command: ProjectTasks.loadOlder({ account: model.account, projectId: model.projectId }) }),
},
```

### What a read holds: `ReplicaResult`

```ts
type ReplicaResult<A, E = ReplicaSyncError> =
  | { _tag: 'Pending' } // nothing saved yet, first fetch running
  | {
      _tag: 'Success';
      value: A;
      fetching: boolean; // refreshing in the background
      stale: boolean; // past staleTime, or catching up
      paused: boolean; // a gate is closed
      hasOlder: boolean;
      loadingOlder: boolean;
      at: number; // oldest checkedAt of its sources, 0 when none was ever fetched
    }
  | {
      _tag: 'Failure';
      error: E;
      value: A | null; // last good value stays
      fetching: boolean;
      failures: number;
    };
```

- A Query's `E` is `ReplicaSyncError { message }`; a Single's is its `error`
  Schema's type or `ReplicaSyncError`.
- First visit: `Pending` → `Success`.
- Return visit: `Success { stale: true, fetching: true }` at once from disk,
  then fresh.
- Refresh fails: `Failure` with the old `value` still there.
- A joined query is `fetching` if any source is, `stale` if any source is.

### When sync runs

Only while something reads it. The first reader (a `read`, or a query that
joins it) loads from disk, then fetches if stale. The last reader leaving
stops polling and focus listeners; memory is freed after `gcTime`; disk
stays. `prefetch(args)` warms it once, on a Single or a Query: it reads the
sources until they are loaded and fresh, fetching only what is past
`staleTime`, then lets them go.

---

## 7. Writing — mutations, optimistic updates, transactions

### Per-row status: `$sync`

```ts
type RowSync =
  | { status: 'synced' }
  | { status: 'pending'; op: 'insert' | 'update' };
```

A pending delete hides the row; if it fails the row comes back `synced` and
the failure shows in transactions. `Replica.value(row)` strips `$sync`,
`$account`, `$computer`.

### Defining a mutation

```ts
export const Transfer = Replica.mutation('Transfer', {
  requires: { wallets: Wallets, entries: Entries, billing: BillingSummary },
  args: Schema.Struct({
    account: Schema.String,
    from: Schema.String,
    to: Schema.String,
    amount: Schema.Number,
    entryId: Schema.String,
    month: Schema.String,
  }),
  error: TransferError,

  // Applied at once, across collections and singles; all undone together on failure.
  optimistic: (a, { wallets, entries, billing }) => {
    const w = wallets.at({ account: a.account });
    w.update(a.from, (d) => {
      d.balance -= a.amount;
    });
    w.update(a.to, (d) => {
      d.balance += a.amount;
    });
    entries
      .at({ account: a.account })
      .insert({ id: a.entryId, walletId: a.from, amount: -a.amount });
    billing.at({ account: a.account, month: a.month }).update((d) => {
      d.spent += a.amount;
    });
  },

  run: (a) => Effect.flatMap(AppApi, (api) => api.transfer(a)),

  // Confirmed values land before the optimistic layer drops: no flicker.
  commit: (result, a, { wallets, entries, billing }) => {
    wallets.at({ account: a.account }).upsert([result.from, result.to]);
    entries.at({ account: a.account }).upsert([result.entry]);
    billing.group({ account: a.account }).refresh(); // every month of this account
  },
});
```

| Required     | In `optimistic`                                                   | In `commit`                                                                                         |
| ------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| a Collection | `.at(keys)`: `insert(row)`, `update(id, d => …)`, `delete(id)`    | `.at(keys)`: `insert(rows)`, `upsert(rows)`, `remove(ids)`, `refresh()`; `.group(sel)`: `refresh()` |
| a Single     | `.at(keys & args)`: `insert(value)`, `update(d => …)`, `delete()` | `.at(keys & args)`: `upsert(value)`, `remove()`, `refresh()`; `.group(sel)`: `refresh()`            |

A Single's handle is already at one value, so its writes take no id. `update`
and `delete` do nothing to a row that is not loaded.

Put what the backend answered in `commit`: `upsert` a changed row, `remove` a
deleted one. The change then stays, even when the list cannot be read. Leave
`commit` out and the touched partitions refresh; if that fails, the saved
rows show again, as they were before the change.

An `upsert` never undoes something newer. With a `version`, the newer version
stays. Without one, an answer is left out when its row changed after the
write began: a live list brought it, or a later write to it answered first.
If a list brought something else than the answer, the source is read again.
`insert` adds a row only when there is none yet.

An optimistic write shows only in the source it was made on: a write on
`.at(...)` does not show in a `.group(...)` source of the same rows until it
is confirmed.

Local-only collections write directly: `Accounts.upsert(rows)`,
`Accounts.update(id, fn)`, `Accounts.remove(ids)` — Commands, with
`Accounts.effect.*` beside them.

### Working offline — `queue` and the outbox

Give a mutation a `queue` and it works offline. Its change is saved on disk,
shows at once, and is sent when it can be, also after a reload.

```ts
export const SendMessage = Replica.mutation('SendMessage', {
  queue: ({ account, chat }) => `${account}/${chat}`,
  requires: { chats: Chats },
  args: Schema.Struct({
    account: Schema.String,
    chat: Schema.String,
    message: Message,
  }),
  optimistic: ({ account, chat, message }, { chats }) =>
    chats.at({ account }).update(chat, (draft) => {
      draft.messages = [
        ...draft.messages.filter(({ id }) => id !== message.id),
        message,
      ];
    }),
  run: (args, { id }) =>
    Effect.gen(function* () {
      const api = yield* Api;
      return yield* api.send({ ...args, id }).pipe(
        Effect.timeout('20 seconds'),
        Effect.catchTag(['TimeoutError', 'NetworkError'], (cause) =>
          Effect.fail(new ReplicaOffline({ cause })),
        ),
      );
    }),
  commit: (saved, { account }, { chats }) =>
    chats.at({ account }).upsert([saved]),
});

const OutboxLive = Replica.outbox([SendMessage, RenameChat]);
```

- `queue` names the line a change waits in. A line is sent one at a time, in
  order. Changes of several mutations that give the same string share a line.
- `run` fails with `ReplicaOffline` when the backend could not be reached: the
  change stays and is sent again. After any other error it is `failed`, and
  the next one goes.
- `id` is the same each time a change is sent. The backend may get it twice,
  so give it the `id` to know it by.
- `optimistic` must be safe on a row that already has the change.
- `SendMessage.run(args)` ends once the change is saved, and fails when the disk
  cannot keep it, so `done` gets no answer. What follows an answer goes in `commit`.
- Provide `Replica.outbox` once, with the app's Layers, on top of the Layers
  of its definitions and of what `run` needs.
- `args` are saved on disk: never put a secret in them.

What can go wrong, and what the app must do about it, is in
[docs/outbox.md](docs/outbox.md#what-can-go-wrong).

### Transactions — pending and failed, typed

```ts
type Tx<Tag, Args, E> = {
  _tag: Tag;
  id: string;
  status: 'pending' | 'failed';
  args: Args;
  error: E | ReplicaMutationError | null;
  attempts: number;
  createdAt: number;
};

// One mutation:    Transfer.transactions
// Several, as one typed union:
export const AppTransactions = Replica.transactions([Transfer, DeleteTodo]);
```

`switch (tx._tag)` is exhaustive, with typed `args` and `error`. A failed
transaction's `error` is the mutation's `error` type, or
`ReplicaMutationError { message }` for a defect, an interruption, or a
mutation with no `error` Schema.

A mutation with a `queue` has two more statuses: `queued`, and `unreadable`
when its saved args no longer fit its `args` Schema; the `args` of that one are
`unknown`. `dismiss(id)` also drops a queued or an unreadable one.

Outside an Actor, `Transfer.transactions.effect.stream` and
`.effect.snapshot` are values, not functions: a `Stream` and an `Effect` of
the list. `.effect.retry(id)` and `.effect.dismiss(id)` sit beside them.

### Using it in an Actor

```ts
// Shape
message: {
  Transfer: Transfer.args,               // the mutation's args are the Message
  Retry:    { id: Schema.String },
  Dismiss:  { id: Schema.String },
},
data: {
  pending: AppTransactions.data,
},

// Build
data: {
  pending: AppTransactions.read(),
},
on: {
  Transfer: (args) => ({ command: Transfer.run(args) }),
  Retry:    ({ id }) => ({ command: AppTransactions.retry(id) }),
  Dismiss:  ({ id }) => ({ command: AppTransactions.dismiss(id) }),
},
```

`Transfer.run(args)` ends with no Message by default: the rows' `$sync` and
`pending` already show what happened, so no `Saving` state is needed. When
the Actor must react, name the Messages:

```ts
Transfer: (args) => ({
  command: Transfer.run(args, {
    done: (result) => ({ _tag: 'Transferred', entryId: result.entry.id }),
    failed: (error) => ({ _tag: 'TransferFailed', reason: error._tag }),
  }),
}),
```

---

## 8. Multi-tab (automatic)

Assumes a PWA behind a Service Worker, so every tab runs the same version.

- **One tab syncs each partition**, held by a Web Lock. If it closes, another
  takes over.
- **Every tab stays in sync.** Writes, deletes, cursor moves and `keep` /
  `clear` go out on a `BroadcastChannel`; open collections update and every
  Actor reading them redraws. An Actor whose account or computer disappeared
  shows its fallback or moves on — that is the Actor's job, not Replica's.
- **Safe deletes.** `clear` waits for other tabs to let go of the prefix.
- **Back to a hidden tab:** it checks its open partitions against disk.
- **Tests:** `ReplicaMemory.shared()` gives several runtimes one store and
  one channel.

---

## 9. Wiring an app

```ts
export const replicaLayer = Layer.mergeAll(
  Accounts.layer,
  Computers.layer,
  Tasks.layer,
  Todos.layer,
  CurrentProfile.layer,
).pipe(
  Layer.provideMerge(ReplicaOpfs.layer({ prefix: 'connect', pool })),
  Layer.provide(AppApiLive),
);

export const AccountShape = Actor.define('Account', {
  requires: Replica.requires(
    ProjectTasks,
    CurrentProfile,
    AppTransactions,
    AccountGroup,
  ),
  // …
});
```

`Replica.requires(...)` lists, once each, the collections and storage the
given definitions read or write.

### Where definitions live in an app

Behind one door, `replica/index.ts`, at the app's root or at the root of the
feature that owns the data:

```text
apps/<app>/src/
├── real.ts  fake.ts              # each picks a storage and builds replicaLayer over it
├── replica/
│   ├── index.ts                  # the door: what Actors import, and replicaLayer
│   ├── groups.ts                 # RootGroup, AccountGroup, ComputerGroup
│   └── …                         # Collections, Singles, shared Queries and Mutations
└── actor-device/                 # reads them through data, writes them by Command
```

- Every Actor below that root may import it. It may read
  `services/*/contract`, and never React, an Actor or a storage door.
- A Query only one Actor reads stays in that Actor's `shape.ts`.
- Monoverse's `kabuki` preset checks this.

## 10. Inspection

`RootGroup.inspect.data` / `RootGroup.inspect.read()` for a DevTools Actor,
`RootGroup.inspect.effect.stream` elsewhere: storage engine and prefix, every
group branch, every open partition with its phase (`loading-disk`,
`catching-up`, `polling`, `live`, `paused`, `backing-off`, `gc-waiting`),
cursor, failures, readers and sizes, and every Single's `checkedAt`.

---

## 11. Package layout

One folder per part of this document. To change something, open the folder
named after it.

```text
foundation/toolkits/replica-toolkit/
├── AGENTS.md  CONTEXT.md  README.md  usage.md  package.json  docs/
└── src/
    ├── index.ts                   # door ".": Replica, Sync, Partition, ReplicaStorage, ReplicaResult; wires storage's map table into Replica
    ├── contract/                  # ReplicaStorage: the Service every part reads, its errors, and shared types
    │
    ├── replica/                   # Replica: groups, tables, reads and writes (docs/tables.md)
    │   ├── replica.ts             #   makeReplica: wires tables/, read/ and write/, handing each its operations
    │   ├── kabuki.ts              #   the Kabuki binding: command, data, follow
    │   ├── group.ts               #   Replica.root / child / keep / clear
    │   ├── inspect.ts             #   Group.inspect
    │   ├── read/                  #   Replica.query: live query and joins, ReplicaResult, observe
    │   ├── write/                 #   Replica.mutation, Replica.transactions and Replica.outbox
    │   ├── preferences/           #   Replica.preference: one value a person chose, on this device
    │   └── tables/
    │       ├── collection.ts      #     Replica.collection: .at / .group / .cachedOnly, local writes
    │       ├── single.ts          #     Replica.single: one row per key, fetch / staleTime / refetchOnFocus
    │       ├── definition.ts      #     what both share: codec, defaults, fingerprint, the Layer
    │       ├── reads.ts           #     the reads read/ gets: describe, lease, refresh, loadOlder
    │       ├── writes.ts          #     the writes write/ gets: .at and .group targets
    │       ├── directory.ts       #     the open tables of a runtime, and their paths
    │       ├── source/            #     .at / .group views over tables
    │       └── table/             #     one live table per path: handle, rows, $sync
    │           └── sync/          #       keeping a partition fresh: leases, runs, status, Partition, Where
    │               └── strategies/ #        Sync.oldToNew / newToOld / snapshot
    │
    ├── storage/                   # where data is kept, and how tabs share it (docs/storage.md)
    │   ├── opfs.ts idb.ts memory.ts #  doors "./opfs", "./idb", "./memory": a driver wired to tabs
    │   ├── tables/                #   makeStorage: handles, gates and table locks
    │   ├── tabs/                  #   Web Locks, the BroadcastChannel bus, tabsFor
    │   └── drivers/               #   memory, idb, opfs: one StorageDriver each
    │
    └── std-toolkit/               # door "./std-toolkit": stdEntity, stdSingle, stdRow
```

| To change…                         | Open                                               |
| ---------------------------------- | -------------------------------------------------- |
| how a Single fetches or goes stale | `replica/tables/single.ts`, `table/sync/status.ts` |
| how a sync strategy pages          | `replica/tables/table/sync/strategies/`            |
| how rollback works                 | `replica/write/`                                   |
| how a queued change is sent        | `replica/write/outbox/sender.ts`                   |
| how a queued change is shown       | `replica/tables/unsent.ts`                         |
| how tabs share a lock              | `storage/tabs/locks.ts`                            |
| what a read emits                  | `replica/read/result.ts`, `table/sync/run.ts`      |

Imports go one way: `replica/`, `storage/` and `std-toolkit/` → `contract/`.
Inside `replica/`, a parent imports its children and hands them callbacks; a
folder reaches another only through its `contract/` index (Monoverse's
`default` preset, with no exceptions). A Single sits with collections
because it is one; `replica.ts` hands it the result schema and `observe`
from `read/`, so it never imports `read/`.

State that belongs to one runtime, such as open tables, the transaction
list and what `inspect` shows, lives in `ReplicaStorage.local`, never in a
module variable, so `ReplicaMemory.shared()` can run several runtimes in one
process.

Tests sit in a `tests/` folder beside the code they test. Why the package is
the way it is: [docs/adr/](docs/adr/).

---

## 12. Later

- Sending queued changes while no tab is open, from a Service Worker.
