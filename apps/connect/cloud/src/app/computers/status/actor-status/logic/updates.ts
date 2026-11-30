import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { targetOf } from '../../../../logic/shared/index.ts';
import { change, restart } from './commands.ts';
import { computerOf, type StatusShape } from './shared/index.ts';

export const init: InitOf<typeof StatusShape> = ({
  computer,
  plugin,
  instance,
}) => ({
  model: {
    computer,
    plugin,
    instance,
    account: null,
    heard: false,
    live: null,
    log: [],
    busy: false,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof StatusShape> = {
  AccountRead: ({ account }) => ({ model: { account, heard: true } }),
  Heard: ({ status }) => ({ model: { live: status } }),
  LogRead: ({ lines }) => ({ model: { log: lines } }),
  Restarted: (_, data) => {
    const computer = computerOf(data);
    const target = computer === null ? null : targetOf(computer);
    return target === null
      ? { model: { problem: 'This Computer can’t be reached right now' } }
      : {
          model: { busy: true, problem: null },
          command: restart({
            target,
            plugin: data.model.plugin,
            name: data.model.instance,
          }),
        };
  },
  InstanceChanged: ({ change: asked }, { model }) => ({
    model: { problem: null },
    command: change({ computer: model.computer, change: asked }),
  }),
  Asked: () => ({}),
  Settled: () => ({ model: { busy: false } }),
  Failed: ({ reason }) => ({ model: { busy: false, problem: reason } }),
};
