import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { clear, persist } from './commands.ts';
import type { ThisDeviceShape } from './shared/index.ts';

export const init: InitOf<typeof ThisDeviceShape> = () => ({
  model: { persisting: false, clearing: false, failed: null },
});

export const updates: UpdatesOf<typeof ThisDeviceShape> = {
  PersistChosen: (_, { model }) =>
    model.persisting
      ? {}
      : { model: { persisting: true }, command: persist({}) },
  PersistEnded: () => ({ model: { persisting: false } }),
  ClearChosen: (_, { model }) =>
    model.clearing
      ? {}
      : { model: { clearing: true, failed: null }, command: clear({}) },
  Cleared: () => ({ model: { clearing: false } }),
  ClearFailed: ({ why }) => ({
    model: { clearing: false, failed: `Couldn’t clear it. ${why}` },
  }),
};
