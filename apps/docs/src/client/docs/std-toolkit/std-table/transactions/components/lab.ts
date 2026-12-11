import { Effect } from 'effect';
import { lab } from '../../../live-table/index.ts';
import { board, moveToHome } from './tasks.ts';

const listed = (boardId: string) =>
  board.entities.tasks
    .query('primary', { pk: { boardId }, '>=': null }, { excludeDeleted: true })
    .pipe(Effect.map((page) => page.items.map((item) => item.value)));

export const transactions = lab({
  table: board,
  actions: [
    {
      label: 'Add t1 to work',
      run: () =>
        board.entities.tasks.insert({
          boardId: 'work',
          taskId: 't1',
          title: 'Plan the week',
        }),
    },
    {
      label: 'Add t1 to home',
      run: () =>
        board.entities.tasks.insert({
          boardId: 'home',
          taskId: 't1',
          title: 'Water the plants',
        }),
    },
    { label: 'Move t1 to home', run: () => moveToHome('t1') },
  ],
  read: {
    label: 'both boards, deleted tasks hidden',
    effect: Effect.all([listed('home'), listed('work')]).pipe(
      Effect.map(([home, work]) => [...home, ...work]),
    ),
  },
});
