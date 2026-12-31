# replica-toolkit

A copy of backend data in the browser for Kabuki apps: Groups, Collections,
Singles, Queries and Mutations on TanStack DB, kept by a Storage Layer. It is
the only Replica in the repo: [ADR 0005](docs/adr/0005-one-replica.md). Its
words are in
[CONTEXT.md](CONTEXT.md); the design every name follows is in
[usage.md](usage.md); how tables, queries, mutations and storage work is in
[docs/tables.md](docs/tables.md), [docs/query.md](docs/query.md),
[docs/mutation.md](docs/mutation.md), [docs/outbox.md](docs/outbox.md) and [docs/storage.md](docs/storage.md).
Where an app puts its definitions is in
[usage.md](usage.md#where-definitions-live-in-an-app).

## Where things are

```text
src/
├── index.ts        door ".": Replica, Sync, Partition, ReplicaStorage, ReplicaResult
├── contract/       ReplicaStorage, its errors, and the types every part shares
├── replica/        Replica: groups, tables, reads and writes (docs/tables.md)
│   ├── replica.ts  wires the three below and hands each its operations
│   ├── kabuki.ts   the Kabuki binding: command, data, follow
│   ├── read/       Replica.query: live queries and joins, read as a ReplicaResult
│   ├── write/      Replica.mutation and Replica.transactions
│   │   └── outbox/ Replica.outbox: changes kept on disk until they are sent (docs/outbox.md)
│   └── tables/     Collections, Singles, the directory, and the reads and writes they give
│       ├── source/ .at / .group: TanStack DB views over tables
│       └── table/  one live table: its handle and its rows
│           └── sync/  leases, runs, requests, status, partitions
│               └── strategies/  Sync.oldToNew / newToOld / snapshot, fetchOne
├── storage/        where data is kept, and how tabs share it (docs/storage.md)
│   ├── opfs.ts     door "./opfs"
│   ├── idb.ts      door "./idb"
│   ├── memory.ts   door "./memory", and .shared() for multi-tab tests
│   ├── tables/     makeStorage: handles, gates, table locks
│   ├── tabs/       Web Locks, the BroadcastChannel bus, tabsFor
│   └── drivers/    memory, idb, opfs: one StorageDriver each, importing nothing beside it
└── std-toolkit/    door "./std-toolkit": stdEntity, stdSingle, stdRow
```

Tests sit in a `tests/` folder beside the code they test. Every storage
driver runs one suite, `src/storage/tests/suite.ts`.

## Rules

- No comments, `//` or `/* */`. Only `/** */` on exported public API.
- Monoverse's `default` preset holds for `src/`: a folder imports only its
  children, and another folder only through a `shared/` or `contract/`
  index. `replica/`, `storage/` and `std-toolkit/` never import each other;
  they import `contract/index.ts`. Inside a folder, a parent wires its
  children and hands each the callbacks it needs; a child never imports its
  parent or a sibling. Check with `pnpm lint:monoverse`.
- `monoverse.json` has no exceptions. `read/` and `write/` never import
  `tables/`: `replica.ts` hands them `reads` and `writes`. `replica/` never
  imports `storage/`: `src/index.ts` hands it the map table. Add no
  exceptions.
- State that belongs to one runtime, such as open tables, the transaction
  list and what `inspect` shows, lives in `ReplicaStorage.local`, never in a
  module variable, so `ReplicaMemory.shared()` can run several runtimes in
  one process.
- Kabuki first. Every public name follows the rule in
  [usage.md](usage.md#the-rule-every-name-follows): `X.data` and
  `X.read(argsFn)` for reads, `X.args` for a Message case, `X.<verb>(args)`
  for a Command, and `X.effect.<verb>` for the plain Effect behind it. Verbs
  are `refresh`, `loadOlder`, `prefetch`, `run`, `retry`, `dismiss`, `keep`
  and `clear`. A new door for Kabuki is never added: the main door already
  speaks it.
- The local copy is a disposable cache. A changed Schema starts a new,
  empty copy and syncs again, so no migration code is written here. The one
  exception is the `$outbox` table: its changes exist nowhere else, so its
  shape stays `'1'` and a new field of it is optional.
- `.js` import extensions, no `import * as`, values exported before types.
- `@effect/vitest` does not run in this package yet: tests use plain
  `vitest` and run Effects with `Effect.runPromise`, as in
  `src/replica/tables/tests/fixtures.ts`.
