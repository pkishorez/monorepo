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

// A key can't change in an update, so a move is an insert on the new board
// and a delete on the old one, committed together.
export const moveToHome = (taskId: string) =>
  Effect.gen(function* () {
    const onWork = yield* board.entities.tasks.get({ boardId: 'work', taskId });
    if (onWork === null) return yield* Effect.fail(`${taskId} is not on work`);
    const arrive = yield* board.entities.tasks.tx.insert({
      ...onWork.value,
      boardId: 'home',
    });
    const leave = yield* board.entities.tasks.tx.delete({
      boardId: 'work',
      taskId,
    });
    return yield* board.transact([arrive, leave]);
  });
