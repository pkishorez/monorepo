import { Console, Effect, Schema } from 'effect';
import { Actor, Command, Runtime } from '@kestack/kabuki';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { oldToNew, Replica, Replicas } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();
type Task = typeof Task.Type;

// The Backend: here, a table in memory. It answers in encoded form.
const table = StdTable.define('backend').primary('pk', 'sk').build();
const backend = StdTable.make(table, {
  tasks: table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build(),
});
let memory = Memory.bind(backend);
const encode = Schema.encodeEffect(Schema.Array(Task.entity));
const insert = (task: Task) =>
  Effect.provide(backend.entities.tasks.insert(task), memory.layer);
const changesAfter = (cursor: string | null) =>
  backend.entities.tasks
    .query('primary', { pk: { boardId: 'work' }, '>=': null })
    .pipe(
      Effect.map(({ items }) =>
        items
          .filter((item) => cursor === null || item.meta._u > cursor)
          .toSorted((a, b) => (a.meta._u < b.meta._u ? -1 : 1)),
      ),
      Effect.flatMap(encode),
      Effect.provide(memory.layer),
    );

// This device's copy, how to read it, and how to write to it.
const Board = Replica.make('board', {
  collections: {
    tasks: {
      schema: Task,
      sync: oldToNew({
        fetch: ({ after }) => changesAfter(after?.meta._u ?? null),
        pollEvery: '1 second',
      }),
    },
  },
});
const BoardTasks = Replica.read('BoardTasks', {
  uses: [Board],
  args: Schema.Struct({}),
  query: () => (q) =>
    q.from({ task: Board.at().tasks }).orderBy(({ task }) => task.taskId),
});
const addTask = Replica.mutation('AddTask', {
  uses: [Board],
  optimistic: (task: Task) => Board.at().tasks.insert(task),
  run: (task) =>
    Effect.gen(function* () {
      yield* Effect.sleep('300 millis');
      if (task.title === '') return yield* Effect.fail('a task needs a title');
      return yield* encode([yield* insert(task)]);
    }),
});

const add = Command.make('add', {
  args: Schema.Struct({ taskId: Schema.String, title: Schema.String }),
  run: ({ taskId, title }) =>
    addTask({ boardId: 'work', taskId, title }).pipe(
      Effect.as({ _tag: 'Ended' as const, how: 'saved' }),
      Effect.catch((why) =>
        Effect.succeed({ _tag: 'Ended' as const, how: `undone: ${why}` }),
      ),
    ),
});

const PageLive = Actor.define('Page', {
  requires: [Board],
  model: { last: Schema.NullOr(Schema.String) },
  message: {
    Added: { taskId: Schema.String, title: Schema.String },
    Ended: { how: Schema.String },
  },
  data: { tasks: BoardTasks.result },
}).build({
  init: () => ({ model: { last: null } }),
  data: { tasks: BoardTasks.follow(() => ({})) },
  on: {
    Added: ({ taskId, title }) => ({
      model: { last: null },
      command: add({ taskId, title }),
    }),
    Ended: ({ how }) => ({ model: { last: how } }),
  },
});

export const program = Effect.gen(function* () {
  memory = Memory.bind(backend);
  yield* insert({ boardId: 'work', taskId: 't1', title: 'Plan the week' });
  const { root } = yield* Runtime.scoped(PageLive, {
    layer: Replicas.layer([Board], MemoryStore.make()),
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
  yield* Console.log('the Backend refuses', root.model.last, titles());
});
