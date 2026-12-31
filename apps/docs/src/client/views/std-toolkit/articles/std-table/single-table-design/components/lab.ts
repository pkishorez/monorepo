import { Effect, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { lab } from '../../../live-table/index.ts';
import { app } from './app.ts';

const BOARDS = ['work', 'home', 'garden'];
const TITLES = [
  'Plan the week',
  'Water the plants',
  'Call home',
  'Fix the bike',
];

export const singleTableDesign = lab({
  table: app,
  actions: [
    {
      label: 'Add a board',
      run: (n) => {
        const boardId = BOARDS[n % BOARDS.length]!;
        return app.entities.boards.insert({
          boardId,
          name: `The ${boardId} board`,
        });
      },
    },
    {
      label: 'Add a task to work',
      run: (n) =>
        app.entities.tasks.insert({
          boardId: 'work',
          taskId: `t${n + 1}`,
          title: TITLES[n % TITLES.length]!,
        }),
    },
    {
      label: 'Save settings',
      run: (n) =>
        app.entities.settings.set({ theme: n % 2 === 0 ? 'dark' : 'light' }),
    },
  ],
  read: {
    label: 'where each row sits',
    effect: Stream.runCollect(StdTable.scan(app)).pipe(
      Effect.map((items) =>
        [...items].map((item) => ({ pk: item.pk, sk: item.sk })),
      ),
    ),
  },
});
