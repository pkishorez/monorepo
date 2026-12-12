import { Console, Effect, Layer } from 'effect';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { board as before } from '../components/table.ts';
import { board } from '../components/task-v2.ts';

export const program = Effect.gen(function* () {
  // Yesterday's app saved two tasks, in the first shape.
  yield* before.entities.tasks.insert({
    boardId: 'work',
    taskId: 't1',
    title: 'Plan the week',
  });
  yield* before.entities.tasks.insert({
    boardId: 'work',
    taskId: 't2',
    title: 'Call home',
  });

  // Today's app lists the board. Every task has a priority.
  const page = yield* board.entities.tasks.query('primary', {
    pk: { boardId: 'work' },
    '>=': null,
  });
  yield* Console.log('the board today', page.items);
}).pipe(Effect.provide(Layer.suspend(() => Memory.bind(board).layer)));
