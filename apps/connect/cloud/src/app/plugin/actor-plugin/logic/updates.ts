import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { turnOn } from './commands.ts';
import type { PluginShape } from './shared/index.ts';

export const init: InitOf<typeof PluginShape> = ({ plugin }) => ({
  model: { plugin, account: null, heard: false },
});

export const updates: UpdatesOf<typeof PluginShape> = {
  AccountRead: ({ account }) => ({ model: { account, heard: true } }),
  TurnedOn: ({ computer }, { model }) => ({
    command: turnOn({ computer, plugin: model.plugin }),
  }),
  Asked: () => ({}),
};
