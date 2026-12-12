import { Effect } from 'effect';
import { lab } from '../../../live-table/index.ts';
import { board } from './settings.ts';

export const singleEntity = lab({
  table: board,
  actions: [
    {
      label: 'Switch to dark',
      run: () => board.entities.settings.getAndUpdate({ theme: 'dark' }),
    },
    {
      label: 'Set sunday, light',
      run: () =>
        board.entities.settings.set({ theme: 'light', weekStartsOn: 'sunday' }),
    },
    { label: 'Reset settings', run: () => board.entities.settings.reset() },
  ],
  read: {
    label: 'what board.entities.settings.get() gives',
    effect: board.entities.settings
      .get()
      .pipe(Effect.map((entity) => [entity.value])),
  },
});
