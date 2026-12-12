import { Console, Effect, Layer, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { app } from '../components/app.ts';

export const program = Effect.gen(function* () {
  // Save one of each kind, through its own entity on app.
  yield* app.entities.boards.insert({ boardId: 'work', name: 'Work' });
  yield* app.entities.tasks.insert({
    boardId: 'work',
    taskId: 't1',
    title: 'Plan the week',
  });
  yield* app.entities.tasks.insert({
    boardId: 'work',
    taskId: 't2',
    title: 'Call home',
  });
  yield* app.entities.settings.set({ theme: 'dark' });

  // Then look at the table itself: every row, as it is stored.
  const rows = yield* Stream.runCollect(StdTable.scan(app));
  for (const row of rows) yield* Console.log(row);

  // A query reads one partition: here, every task on the work board.
  const work = yield* app.entities.tasks.query('primary', {
    pk: { boardId: 'work' },
    '>=': null,
  });
  yield* Console.log(work.items.map((item) => item.value));
}).pipe(Effect.provide(Layer.suspend(() => Memory.bind(app).layer)));
