import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { toggle } from './commands.ts';
import {
  type Device,
  findComputer,
  freshAccount,
  listedOver,
  settledOver,
  targetOf,
  toggledOver,
} from './shared/index.ts';

export const init: InitOf<typeof Device> = () => ({
  model: { account: null },
});

export const updates: UpdatesOf<typeof Device> = {
  AccountChanged: ({ id }, { model }) =>
    id === (model.account?.id ?? null)
      ? {}
      : { model: { account: id === null ? null : freshAccount(id) } },
  Listed: ({ computers, at }, { model }) =>
    model.account === null
      ? {}
      : { model: { account: listedOver(model.account, computers, at) } },
  ListFailed: ({ reason }, { model }) =>
    model.account === null
      ? {}
      : { model: { account: { ...model.account, problem: reason } } },
  Toggled: ({ computer, plugin, enabled }, { model }) => {
    if (model.account === null) return {};
    const found = findComputer(model.account, computer);
    if (found === null) return {};
    return {
      model: {
        account: toggledOver(model.account, computer, plugin, enabled),
      },
      command: toggle({ computer, plugin, enabled, target: targetOf(found) }),
    };
  },
  ToggleSettled: ({ computer, plugin }, { model }) =>
    model.account === null
      ? {}
      : { model: { account: settledOver(model.account, computer, plugin) } },
  ToggleFailed: ({ computer, plugin, reason }, { model }) =>
    model.account === null
      ? {}
      : {
          model: {
            account: {
              ...settledOver(model.account, computer, plugin),
              problem: `Couldn’t change ${plugin}: ${reason}`,
            },
          },
        },
};
