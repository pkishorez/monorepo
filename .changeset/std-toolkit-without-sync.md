---
'@kestack/std-toolkit': patch
---

`sync` is gone. `@kestack/replica-toolkit` replaces it: a local copy of your Backend's data on each device, read by Kabuki Actors.

**Breaking**

- `@kestack/std-toolkit/sync`, `/sync/paced`, `/sync/idb` and `/sync/memory` are removed. Stay on `0.0.6` until you have moved.
- `@tanstack/react-db` and `react` are no longer peers.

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
import { Partition, Replica, Sync } from '@kestack/replica-toolkit';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import {
  stdEntity,
  stdRow,
  type StdRow,
} from '@kestack/replica-toolkit/std-toolkit';

const Tasks = Replica.collection('tasks', {
  ...stdEntity(Task),
  partitions: [
    Partition.by(['boardId'], ({ boardId }) =>
      Sync.oldToNew<StdRow<typeof Task.Type>>({
        fetch: ({ after }) =>
          Effect.map(api.tasks(boardId, after?._u), (page) => page.map(stdRow)),
      }),
    ),
  ],
});
const BoardTasks = Replica.query('BoardTasks', {
  requires: { tasks: Tasks },
  args: Schema.Struct({ boardId: Schema.String }),
  query:
    ({ boardId }, { tasks }) =>
    (q) =>
      q.from({ t: tasks.at() }).where(({ t }) => eq(t.boardId, boardId)),
});
const Rename = Replica.mutation('Rename', {
  requires: { tasks: Tasks },
  args: Schema.Struct({ id: Schema.String, title: Schema.String }),
  optimistic: ({ id, title }, { tasks }) =>
    tasks.at().update(id, (task) => {
      task.title = title;
    }),
  run: (args) => api.rename(args),
});
// the app's Layer; an Actor reads `BoardTasks.data` and `BoardTasks.read` in its `data`
Tasks.layer.pipe(Layer.provideMerge(ReplicaIdb.layer({ prefix: 'board' })));
```

- `global` is `sync`. `windows` is `partitions`, one `Partition.by` per field.
- `Sync.idb()` is `ReplicaIdb.layer({ prefix })`, and `Sync.memory()` is `ReplicaMemory.layer()`. `Sync.idb.list` and `Sync.idb.remove` are a Group's `keep` and `clear`.
- A name per person becomes a Group: `Replica.root().child('account')`, read with `tasks.at({ account })`.
- Paced writes, `inOrder` and `strategy.make` have no replacement. Wait or queue in the Actor that writes.
- The databases named `std-sync:<name>` stay on the device and are not read. The data is fetched again; delete the old ones with `indexedDB.deleteDatabase`.
