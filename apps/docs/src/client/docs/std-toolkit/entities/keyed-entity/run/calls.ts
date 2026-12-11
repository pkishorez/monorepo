import { Console, Effect, Layer } from 'effect';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { board } from '../../board/board.ts';

const t1 = { boardId: 'work', taskId: 't1' };

export const program = Effect.gen(function* () {
  // insert: save a new task. A second insert of the same key would fail.
  yield* board.entities.tasks.insert({
    ...t1,
    title: 'Plan the week',
    priority: 'low',
    done: false,
  });
  yield* board.entities.tasks.insert({
    boardId: 'work',
    taskId: 't2',
    title: 'Call home',
    priority: 'high',
    done: false,
  });

  // get: one task by its key, or null.
  yield* Console.log('get t1', yield* board.entities.tasks.get(t1));

  // query: every task on one board, in key order.
  const work = yield* board.entities.tasks.query('primary', {
    pk: { boardId: 'work' },
    '>=': null,
  });
  yield* Console.log('query work', work.items);

  // getAndUpdate: change only the fields you name.
  yield* Console.log(
    'update t1',
    yield* board.entities.tasks.getAndUpdate(t1, { done: true }),
  );

  // delete: leaves a tombstone, marked _d.
  yield* Console.log('delete t1', yield* board.entities.tasks.delete(t1));
}).pipe(Effect.provide(Layer.suspend(() => Memory.bind(board).layer)));
