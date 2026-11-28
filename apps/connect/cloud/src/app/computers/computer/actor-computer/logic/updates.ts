import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { toggle } from './commands.ts';
import type { ComputerShape } from './shared/index.ts';

export const init: InitOf<typeof ComputerShape> = ({ id }) => ({
  model: { id, account: null, heard: false },
});

export const updates: UpdatesOf<typeof ComputerShape> = {
  AccountRead: ({ account }) => ({ model: { account, heard: true } }),
  Toggled: ({ plugin, enabled }, { model }) => ({
    command: toggle({ computer: model.id, plugin, enabled }),
  }),
  Asked: () => ({}),
};
