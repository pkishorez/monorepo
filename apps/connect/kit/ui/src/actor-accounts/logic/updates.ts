import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { reload } from './commands.js';
import type { AccountsShape } from './shared/index.js';

export const init: InitOf<typeof AccountsShape> = () => ({
  state: { _tag: 'Opening' },
  model: { reach: { _tag: 'Answers' }, waited: false, heard: null },
});

const open = (account: string) => ({
  state: { _tag: 'Open' as const, account },
});

const clears = { ClearAsked: () => ({ state: { _tag: 'Clearing' as const } }) };

export const updates: UpdatesOf<typeof AccountsShape> = {
  Reached: ({ reach }) => ({ model: { reach } }),
  Waited: () => ({ model: { waited: true } }),
};

export const openingUpdates: UpdatesOf<typeof AccountsShape, 'Opening'> = {
  ...clears,
  SessionAnswered: ({ account }) => ({ model: { heard: account } }),
  HostAnswered: ({ account }, { model }) => {
    const found = model.heard ?? account;
    return found === null ? { state: { _tag: 'Recalling' } } : open(found);
  },
};

export const recallingUpdates: UpdatesOf<typeof AccountsShape, 'Recalling'> = {
  ...clears,
  SessionAnswered: ({ account }) => open(account),
  Recalled: ({ account }) =>
    account === null ? { state: { _tag: 'Waiting' } } : open(account),
};

export const waitingUpdates: UpdatesOf<typeof AccountsShape, 'Waiting'> = {
  ...clears,
  SessionAnswered: ({ account }) => open(account),
};

export const openUpdates: UpdatesOf<typeof AccountsShape, 'Open'> = {
  ...clears,
  SessionAnswered: ({ account }, { state }) =>
    account === state.account ? {} : open(account),
};

export const clearingUpdates: UpdatesOf<typeof AccountsShape, 'Clearing'> = {
  NotCleared: ({ why }) => ({ state: { _tag: 'ClearFailed', why } }),
};

export const clearFailedUpdates: UpdatesOf<
  typeof AccountsShape,
  'ClearFailed'
> = {
  ReloadAsked: () => ({ command: reload({}) }),
};
