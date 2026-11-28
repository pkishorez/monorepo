import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { PluginsShape } from './shared/index.ts';

export const init: InitOf<typeof PluginsShape> = () => ({
  model: { account: null, heard: false },
});

export const updates: UpdatesOf<typeof PluginsShape> = {
  AccountRead: ({ account }) => ({ model: { account, heard: true } }),
};
