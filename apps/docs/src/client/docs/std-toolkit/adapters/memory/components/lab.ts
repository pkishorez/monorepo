import { Effect } from 'effect';
import { lab } from '../../../live-table/index.ts';
import { board } from './board.ts';

const TITLES = [
  'Plan the week',
  'Water the plants',
  'Call home',
  'Fix the bike',
];

export const memoryLab = lab({
  table: board,
  actions: [
    {
      label: 'Insert a task',
      run: (n) =>
        board.entities.tasks.insert({
          boardId: 'work',
          taskId: `t${n + 1}`,
          title: TITLES[n % TITLES.length]!,
        }),
    },
    {
      label: 'Rename t1',
      run: (n) =>
        board.entities.tasks.getAndUpdate(
          { boardId: 'work', taskId: 't1' },
          { title: `Plan the week (take ${n + 2})` },
        ),
    },
    {
      label: 'Delete t1',
      run: () => board.entities.tasks.delete({ boardId: 'work', taskId: 't1' }),
    },
  ],
  read: {
    label: 'by a query that excludes deleted tasks',
    effect: board.entities.tasks
      .query(
        'primary',
        { pk: { boardId: 'work' }, '>=': null },
        { excludeDeleted: true },
      )
      .pipe(Effect.map((page) => page.items.map((item) => item.value))),
  },
});
