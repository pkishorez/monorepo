import { lab } from '../../../live-table/index.ts';
import { workBoard } from './board.ts';
import { board } from './table.ts';

const TITLES = [
  'Plan the week',
  'Water the plants',
  'Call home',
  'Fix the bike',
];
const t1 = { boardId: 'work', taskId: 't1' };

export const quickStart = lab({
  table: board,
  actions: [
    {
      label: 'Add a task',
      run: (n) =>
        board.entities.tasks.insert({
          boardId: 'work',
          taskId: `t${n + 1}`,
          title: TITLES[n % TITLES.length]!,
        }),
    },
    {
      label: 'Rename t1',
      run: () =>
        board.entities.tasks.getAndUpdate(t1, { title: 'Plan the month' }),
    },
    { label: 'Delete t1', run: () => board.entities.tasks.delete(t1) },
  ],
  read: { label: "the 'work' board, by query", effect: workBoard },
});
