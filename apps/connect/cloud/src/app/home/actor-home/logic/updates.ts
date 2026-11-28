import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { HomeShape } from './shared/index.ts';

export const init: InitOf<typeof HomeShape> = () => ({
  model: {
    account: null,
    computers: [],
    at: 0,
    filter: null,
    listed: false,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof HomeShape> = {
  AccountChanged: ({ account }, { model }) =>
    account === model.account
      ? {}
      : { model: { account, computers: [], filter: null, listed: false } },
  Listed: ({ computers, at }, { model }) => ({
    model: {
      computers,
      at,
      listed: true,
      problem: null,
      filter: computers.some(({ id }) => id === model.filter)
        ? model.filter
        : null,
    },
  }),
  ListFailed: ({ reason }) => ({ model: { problem: reason } }),
  Filtered: ({ computer }) => ({ model: { filter: computer } }),
};
