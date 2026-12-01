import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import type { TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: { dropped: [] },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  Picked: ({ computer, name }) => ({
    command: Router.replace(
      PluginUi.route(TodosPlugin, { _tag: 'Instance', computer, name }),
    ),
  }),
  UpAsked: () => ({ command: PluginUi.home() }),
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
};
