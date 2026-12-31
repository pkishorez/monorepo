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

// The titles on the 'work' board, leaving out deleted tasks.
export const titles = board.entities.tasks
  .query(
    'primary',
    { pk: { boardId: 'work' }, '>=': null },
    { excludeDeleted: true },
  )
  .pipe(Effect.map((page) => page.items.map((item) => item.value.title)));
