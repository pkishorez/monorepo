import type { UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';
import type { PluginShape } from './shared/index.ts';

export const updates: UpdatesOf<typeof PluginShape> = {
  Upped: () => ({ command: Router.replace(router.Home()) }),
  StatusOpened: ({ computer, instance }, { model }) => ({
    command: Router.push(
      router.Status({ id: computer, plugin: model.plugin, instance }),
    ),
  }),
  SettingsOpened: () => ({ command: Router.push(router.Settings()) }),
};
