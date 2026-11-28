import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { targetOf } from '../../../../logic/shared/index.ts';
import { restart, toggle } from './commands.ts';
import type { StatusShape } from './shared/index.ts';

export const init: InitOf<typeof StatusShape> = ({ computer, plugin }) => ({
  model: {
    computer,
    plugin,
    account: null,
    row: null,
    enabled: null,
    live: null,
    heard: false,
    log: [],
    at: 0,
    busy: false,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof StatusShape> = {
  AccountChanged: ({ account }, { model }) =>
    account === model.account
      ? {}
      : {
          model: {
            account,
            row: null,
            enabled: null,
            live: null,
            heard: false,
          },
        },
  Listed: ({ row, enabled, at }) => ({
    model: { row, enabled, at, heard: true },
  }),
  ListFailed: ({ reason }) => ({ model: { problem: reason } }),
  Heard: ({ status }) => ({ model: { live: status } }),
  LogRead: ({ lines }) => ({ model: { log: lines } }),
  Restarted: (_, { model }) => {
    const target = model.row === null ? null : targetOf(model.row);
    return target === null
      ? { model: { problem: 'This Computer cannot be reached now' } }
      : {
          model: { busy: true, problem: null },
          command: restart({ target, plugin: model.plugin }),
        };
  },
  Toggled: ({ enabled }, { model }) => ({
    model: { busy: true, enabled, problem: null },
    command: toggle({
      computer: model.computer,
      plugin: model.plugin,
      enabled,
      target: model.row === null ? null : targetOf(model.row),
    }),
  }),
  Settled: () => ({ model: { busy: false } }),
  Failed: ({ reason }) => ({ model: { busy: false, problem: reason } }),
};
