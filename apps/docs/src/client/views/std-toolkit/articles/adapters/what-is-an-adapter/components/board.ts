import { Effect, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
export const board = StdTable.make(table, { tasks });

// Save two tasks, then list the board. Nothing here names a database:
// its type says only that it needs the table called 'board'.
//   Effect<Array<Entity<Task>>, DatabaseError, StdTableService<'board'>>
export const saveAndList = Effect.gen(function* () {
  yield* board.entities.tasks.insert({
    boardId: 'work',
    taskId: 't1',
    title: 'Plan the week',
  });
  yield* board.entities.tasks.insert({
    boardId: 'work',
    taskId: 't2',
    title: 'Water the plants',
  });
  const page = yield* board.entities.tasks.query('primary', {
    pk: { boardId: 'work' },
    '>=': null,
  });
  return page.items;
});
