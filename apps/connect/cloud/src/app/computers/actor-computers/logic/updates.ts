import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { targetOf } from '../../../logic/shared/index.ts';
import { toggle } from './commands.ts';
import { busyKey, type ComputersShape } from './shared/index.ts';

export const init: InitOf<typeof ComputersShape> = () => ({
  model: {
    account: null,
    computers: [],
    choices: {},
    at: 0,
    busy: [],
    problem: null,
    listed: false,
  },
});

export const updates: UpdatesOf<typeof ComputersShape> = {
  AccountChanged: ({ account }, { model }) =>
    account === model.account
      ? {}
      : {
          model: {
            account,
            computers: [],
            choices: {},
            listed: false,
            problem: null,
          },
        },
  Listed: ({ computers, choices, at }) => ({
    model: { computers, choices, at, listed: true, problem: null },
  }),
  ListFailed: ({ reason }) => ({ model: { problem: reason } }),
  Toggled: ({ computer, plugin, enabled }, { model }) => {
    const row = model.computers.find((each) => each.id === computer);
    return {
      model: {
        busy: [...model.busy, busyKey(computer, plugin)],
        choices: {
          ...model.choices,
          [computer]: (model.choices[computer] ?? []).map((each) =>
            each.name === plugin ? { ...each, enabled } : each,
          ),
        },
      },
      command: toggle({
        computer,
        plugin,
        enabled,
        target: row === undefined ? null : targetOf(row),
      }),
    };
  },
  ToggleSettled: ({ computer, plugin }, { model }) => ({
    model: {
      busy: model.busy.filter((each) => each !== busyKey(computer, plugin)),
    },
  }),
  ToggleFailed: ({ computer, plugin, reason }, { model }) => ({
    model: {
      busy: model.busy.filter((each) => each !== busyKey(computer, plugin)),
      problem: `Couldn’t change ${plugin}: ${reason}`,
    },
  }),
};
