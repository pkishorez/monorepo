import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';
import { act, retry } from './commands.ts';
import { type StatusShape, targetOf } from './shared/index.ts';

export const init: InitOf<typeof StatusShape> = ({
  computer,
  plugin,
  instance,
}) => ({
  model: {
    account: null,
    computer,
    plugin,
    instance,
    live: null,
    lines: null,
    asking: null,
    failed: null,
    deleting: false,
  },
});

export const updates: UpdatesOf<typeof StatusShape> = {
  AccountKnown: ({ account }) => ({ model: { account } }),
  Heard: ({ status }) => ({ model: { live: status } }),
  LogRead: ({ lines }) => ({ model: { lines } }),
  Asked: ({ action }, data) => {
    const { model } = data;
    if (model.asking !== null || model.account === null) return {};
    return {
      model: {
        asking: action,
        failed: null,
        ...(action === 'Stop' || action === 'Restart' || action === 'Delete'
          ? { live: null }
          : {}),
      },
      command: act({
        action,
        account: model.account,
        computer: model.computer,
        plugin: model.plugin,
        name: model.instance,
        target: targetOf(data),
      }),
    };
  },
  DeleteOpened: () => ({ model: { deleting: true, failed: null } }),
  DeleteClosed: (_, { model }) =>
    model.asking === 'Delete' ? {} : { model: { deleting: false } },
  Settled: ({ action }, { model }) =>
    action === 'Delete'
      ? {
          model: { asking: null, deleting: false },
          command: Router.backTo(router.Computer({ id: model.computer })),
        }
      : { model: { asking: null } },
  Failed: ({ action, reason }) => ({
    model: { asking: null, failed: { action, reason } },
  }),
  FailureSeen: () => ({ model: { failed: null } }),
  Upped: (_, { model }) => ({
    command: Router.replace(router.Computer({ id: model.computer })),
  }),
  Retried: () => ({ command: retry({}) }),
};
