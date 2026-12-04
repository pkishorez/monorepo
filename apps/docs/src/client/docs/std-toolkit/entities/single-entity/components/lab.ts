import { Effect } from 'effect';
import { lab } from '../../../live-table/index.ts';
import { board } from './settings.ts';

export const singleEntity = lab({
  table: board,
  actions: [
    {
      label: 'Switch to dark',
      run: () => board.settings.getAndUpdate({ theme: 'dark' }),
    },
    {
      label: 'Put sunday, light',
      run: () => board.settings.put({ theme: 'light', weekStartsOn: 'sunday' }),
    },
    { label: 'Reset settings', run: () => board.settings.reset() },
  ],
  read: {
    label: 'what board.settings.get() gives',
    effect: board.settings.get().pipe(Effect.map((entity) => [entity.value])),
  },
});
