import { Console, Effect } from 'effect';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { board, titles } from '../components/board.ts';

export const program = Effect.gen(function* () {
  // Two bindings, two tables: each Memory.bind starts empty.
  const first = Memory.bind(board);
  const second = Memory.bind(board);

  // Save a task through the first table's layer.
  yield* board.entities.tasks
    .insert({ boardId: 'work', taskId: 't1', title: 'Plan the week' })
    .pipe(Effect.provide(first.layer));

  // A later program on the same layer sees it; the other table does not.
  yield* Console.log(
    'first table',
    yield* titles.pipe(Effect.provide(first.layer)),
  );
  yield* Console.log(
    'second table',
    yield* titles.pipe(Effect.provide(second.layer)),
  );
});
