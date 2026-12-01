import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { add } from './commands.ts';
import { canAdd, shownOf, type TodoScreenShape } from './shared/index.ts';

export const init: InitOf<typeof TodoScreenShape> = ({ key }) => ({
  model: { key, draft: '', adding: null, problem: null },
});

export const updates: UpdatesOf<typeof TodoScreenShape> = {
  Drafted: ({ title }) => ({ model: { draft: title, problem: null } }),
  AddAsked: (_, data) => {
    if (!canAdd(data)) return {};
    const title = data.model.draft.trim();
    return {
      model: { adding: title, problem: null },
      command: add({ key: data.model.key, title }),
    };
  },
  AddEnded: ({ title, failed }, { model }) =>
    failed === null
      ? {
          model: {
            adding: null,
            draft: model.draft.trim() === title ? '' : model.draft,
          },
        }
      : { model: { adding: null, problem: failed } },
  UpAsked: () => ({
    command: Router.replace(PluginUi.route(TodosPlugin)),
  }),
  StatusAsked: (_, data) => {
    const shown = shownOf(data);
    return shown === null
      ? {}
      : {
          command: PluginUi.status(TodosPlugin, shown),
        };
  },
};
