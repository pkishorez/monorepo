import { Console, Effect, Layer, Schema } from 'effect';
import { Actor, Runtime } from '@kestack/kabuki';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import {
  stdEntity,
  stdRow,
  type StdRow,
} from '@kestack/replica-toolkit/std-toolkit';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();
type Task = typeof Task.Type;

// The Backend: here, a table in memory.
const table = StdTable.define('backend').primary('pk', 'sk').build();
const backend = StdTable.make(table, {
  tasks: table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build(),
});
let memory = Memory.bind(backend);
const insert = (task: Task) =>
  Effect.provide(backend.entities.tasks.insert(task), memory.layer);
const changesAfter = (cursor: string | undefined) =>
  backend.entities.tasks
    .query('primary', { pk: { boardId: 'work' }, '>=': null })
    .pipe(
      Effect.map(({ items }) =>
        items.filter((item) => cursor === undefined || item.meta._u > cursor),
      ),
      Effect.provide(memory.layer),
    );

// This device's copy, how to read it, and how to write to it.
const Tasks = Replica.collection('tasks', {
  ...stdEntity(Task),
  sync: () =>
    Sync.oldToNew<StdRow<Task>>({
      fetch: ({ after }) =>
        Effect.map(changesAfter(after?._u), (page) => page.map(stdRow)),
      pollEvery: '1 second',
    }),
});
const BoardTasks = Replica.query('BoardTasks', {
  requires: { tasks: Tasks },
  args: Schema.Struct({}),
  query:
    (_, { tasks }) =>
    (q) =>
      q.from({ task: tasks.at() }).orderBy(({ task }) => task.taskId),
});
const AddTask = Replica.mutation('AddTask', {
  requires: { tasks: Tasks },
  args: Schema.Struct({ taskId: Schema.String, title: Schema.String }),
  error: Schema.String,
  // Not saved yet, so it has no _u of its own.
  optimistic: ({ taskId, title }, { tasks }) =>
    tasks.at().insert({ boardId: 'work', taskId, title, _u: '', _d: false }),
  run: ({ taskId, title }) =>
    Effect.gen(function* () {
      yield* Effect.sleep('300 millis');
      if (title === '') return yield* Effect.fail('a task needs a title');
      return yield* insert({ boardId: 'work', taskId, title });
    }),
  commit: (saved, _, { tasks }) => tasks.at().upsert([stdRow(saved)]),
});

const PageLive = Actor.define('Page', {
  requires: Replica.requires(BoardTasks, AddTask),
  model: { last: Schema.NullOr(Schema.String) },
  message: { Added: AddTask.args, Ended: { how: Schema.String } },
  data: { tasks: BoardTasks.data },
}).build({
  init: () => ({ model: { last: null } }),
  data: { tasks: BoardTasks.read(() => ({})) },
  on: {
    Added: (args) => ({
      model: { last: null },
      command: AddTask.run(args, {
        done: () => ({ _tag: 'Ended', how: 'saved' }),
        failed: (why) => ({
          _tag: 'Ended',
          how: `undone: ${typeof why === 'string' ? why : why.message}`,
        }),
      }),
    }),
    Ended: ({ how }) => ({ model: { last: how } }),
  },
});

export const program = Effect.gen(function* () {
  memory = Memory.bind(backend);
  yield* insert({ boardId: 'work', taskId: 't1', title: 'Plan the week' });
  const { root } = yield* Runtime.scoped(PageLive, {
    layer: Tasks.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
  });
  const titles = () => {
    const tasks = root.data.tasks.value;
    return tasks._tag === 'Pending'
      ? 'Pending'
      : (tasks.value ?? []).map(({ title }) => title);
  };

  yield* Console.log('the page opens', titles());
  yield* root.until(() => titles().length === 1);
  yield* Console.log('the first fetch lands', titles());

  // Shown at once, before the Backend has answered.
  root.send({ _tag: 'Added', taskId: 't2', title: 'Water the plants' });
  yield* root.until(() => titles().length === 2);
  yield* Console.log('you add a task', titles());
  yield* root.until((page) => page.model.last !== null);
  yield* Console.log('the Backend answers', root.model.last, titles());

  // The Backend refuses a task with no title, so the change goes.
  root.send({ _tag: 'Added', taskId: 't3', title: '' });
  yield* root.until(() => titles().length === 3);
  yield* Console.log('you add one with no title', titles());
  yield* root.until((page) => page.model.last !== null);
  yield* root.until(() => titles().length === 2);
  yield* Console.log('the Backend refuses', root.model.last, titles());
});
