---
'@kestack/std-toolkit': patch
---

`sync` is gone. `@kestack/std-toolkit/replica` replaces it: a local copy of your Backend's data on each device, read by Kabuki Actors.

**Breaking**

- `@kestack/std-toolkit/sync`, `/sync/paced`, `/sync/idb` and `/sync/memory` are removed. Stay on `0.0.6` until you have moved.
- `@tanstack/react-db` and `react` are no longer peers. `/replica` needs `@tanstack/db` and `@kestack/kabuki`.

**How to move**

Before:

```ts
const app = createStdSync({ name: 'board', store: Sync.idb() });
const tasks = app.collection(Task, {
  sync: { windows: { boardId: (boardId) => strategy.oldToNew({ fetch }) } },
  onUpdate: ({ current, updates }) => api.updateTask(current, updates),
});
// in React
const { data } = useLiveQuery((q) =>
  q.from({ t: tasks }).where(({ t }) => eq(t.boardId, 'work')),
);
```

After:

```ts
const Board = Replica.make('board', {
  collections: {
    tasks: {
      schema: Task,
      by: 'boardId',
      sync: (boardId: string) => oldToNew({ fetch }),
    },
  },
});
const BoardTasks = Replica.read('BoardTasks', {
  uses: [Board],
  args: Schema.Struct({ boardId: Schema.String }),
  query: (args) => (q) =>
    q
      .from({ t: Board.at().tasks })
      .where(({ t }) => eq(t.boardId, args.boardId)),
});
const Rename = Replica.mutation('Rename', {
  uses: [Board],
  optimistic: ({ id, title }: { id: string; title: string }) =>
    Board.at().tasks.update(id, (task) => {
      task.title = title;
    }),
  run: (args) => api.rename(args),
});
// the app's Layer; an Actor reads `BoardTasks.result` in its `data`
Replicas.layer([Board], IdbStore.make({ name: 'board' }));
```

- A Strategy's `fetch` and a Mutation's `run` now answer Entities in encoded form, as the Backend sends them: drop the decoding.
- `global` is a Collection with no `by`. `windows` is `by` with one Strategy per value. `settleWindow` moves from the Collection to the Strategy.
- `Sync.idb()` is `IdbStore.make({ name })`, and `Sync.memory()` is `MemoryStore.make()`. `Sync.idb.list` and `Sync.idb.remove` are `list`, `remove` and `prune` on the `Store` service.
- A name per person becomes a Key: `Replica.make(name, { key: Schema.String, … })`, read with `Board.at(userId)`.
- `strategy.make` is a plain object: `{ name, state, initial, run }`, typed `Strategy`.
- Paced writes and `inOrder` have no replacement. Wait or queue in the Actor that writes.
- The databases named `std-sync:<name>` stay on the device and are not read. The data is fetched again; delete the old ones with `indexedDB.deleteDatabase`.
