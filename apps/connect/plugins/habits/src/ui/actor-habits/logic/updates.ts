import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { remove, rename } from './commands.ts';
import { homeRoute, type HabitsShape } from './shared/index.ts';

export const init: InitOf<typeof HabitsShape> = () => ({
  model: { renaming: {} },
});

export const updates: UpdatesOf<typeof HabitsShape> = {
  RenameAsked: ({ id, name }, { model }) => ({
    model: { renaming: { ...model.renaming, [id]: name } },
    command: rename({ id, name }),
  }),
  RenameEnded: ({ id }, { model }) => {
    const { [id]: _ended, ...renaming } = model.renaming;
    return { model: { renaming } };
  },
  RemoveConfirmed: ({ id, name }) => ({
    command: [Router.push(homeRoute), remove({ id, name })],
  }),
};
