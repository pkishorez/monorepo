import { Effect } from 'effect';
import { lab } from '../../../live-table/index.ts';
import { board, lastRelease, reindexAll } from './tasks.ts';

const TITLES = [
  'Plan the week',
  'Water the plants',
  'Call home',
  'Fix the bike',
];

export const driftAndReindex = lab({
  table: board,
  actions: [
    {
      label: 'Save with the last release',
      run: (n) =>
        lastRelease.entities.tasks.insert({
          boardId: 'work',
          taskId: `old-${n + 1}`,
          title: TITLES[n % TITLES.length]!,
          priority: 'high',
        }),
    },
    {
      label: 'Save with this release',
      run: (n) =>
        board.entities.tasks.insert({
          boardId: 'work',
          taskId: `new-${n + 1}`,
          title: TITLES[(n + 2) % TITLES.length]!,
          priority: 'high',
        }),
    },
    { label: 'Reindex', run: () => reindexAll },
  ],
  read: {
    label: "what byPriority finds for 'high'",
    effect: board.entities.tasks
      .query('byPriority', { pk: { priority: 'high' }, '>=': null })
      .pipe(Effect.map((page) => page.items.map((item) => item.value))),
  },
});
