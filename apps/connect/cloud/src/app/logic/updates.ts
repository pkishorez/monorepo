import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { change } from './commands.ts';
import {
  askedOver,
  type Device,
  findComputer,
  freshAccount,
  keyOf,
  listedOver,
  settledOver,
  targetOf,
} from './shared/index.ts';

export const init: InitOf<typeof Device> = () => ({
  model: { account: null },
});

export const updates: UpdatesOf<typeof Device> = {
  AccountChanged: ({ id }, { model }) =>
    id === (model.account?.id ?? null)
      ? {}
      : { model: { account: id === null ? null : freshAccount(id) } },
  Listed: ({ computers, catalog, at }, { model }) =>
    model.account === null
      ? {}
      : {
          model: {
            account: listedOver(model.account, computers, catalog, at),
          },
        },
  ListFailed: ({ reason }, { model }) =>
    model.account === null
      ? {}
      : { model: { account: { ...model.account, problem: reason } } },
  InstanceChanged: ({ computer, change: asked }, { model }) => {
    if (model.account === null) return {};
    const found = findComputer(model.account, computer);
    if (found === null) return {};
    return {
      model: {
        account: askedOver(model.account, computer, keyOf(asked)),
      },
      command: change({ computer, change: asked, target: targetOf(found) }),
    };
  },
  ChangeSettled: ({ computer, key }, { model }) =>
    model.account === null
      ? {}
      : { model: { account: settledOver(model.account, computer, key) } },
  ChangeFailed: ({ computer, key, reason }, { model }) =>
    model.account === null
      ? {}
      : {
          model: {
            account: {
              ...settledOver(model.account, computer, key),
              problem: `Couldn’t change ${key}: ${reason}`,
            },
          },
        },
};
