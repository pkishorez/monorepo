import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { PluginShape } from './shared/index.ts';

export const init: InitOf<typeof PluginShape> = ({ plugin }) => ({
  model: { plugin, account: null, computers: [], at: 0, listed: false },
});

export const updates: UpdatesOf<typeof PluginShape> = {
  AccountChanged: ({ account }, { model }) =>
    account === model.account
      ? {}
      : { model: { account, computers: [], listed: false } },
  Listed: ({ computers, at }) => ({ model: { computers, at, listed: true } }),
  ListFailed: () => ({}),
};
