import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ComputersShape } from './shared/index.ts';

export const init: InitOf<typeof ComputersShape> = () => ({
  model: { account: null, heard: false },
});

export const updates: UpdatesOf<typeof ComputersShape> = {
  AccountRead: ({ account }) => ({ model: { account, heard: true } }),
};
