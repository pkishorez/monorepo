import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';
import { clear } from './commands.ts';
import type { SettingsShape } from './shared/index.ts';

export const init: InitOf<typeof SettingsShape> = () => ({
  model: { clearing: false, pending: false, cleared: false },
});

export const updates: UpdatesOf<typeof SettingsShape> = {
  ClearOpened: () => ({ model: { clearing: true, cleared: false } }),
  ClearClosed: (_, { model }) =>
    model.pending ? {} : { model: { clearing: false } },
  ClearConfirmed: (_, { model }) =>
    model.pending ? {} : { model: { pending: true }, command: clear({}) },
  Cleared: () => ({
    model: { pending: false, clearing: false, cleared: true },
  }),
  Upped: () => ({ command: Router.replace(router.Home()) }),
};
