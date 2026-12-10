import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  targetOf,
  writesChosen,
  writesDismissed,
  writesEnded,
} from '../../../../../logic/shared/index.ts';
import { add, change } from './commands.ts';
import { type PluginsShape, problemOf } from './shared/index.ts';

export const init: InitOf<typeof PluginsShape> = ({ account }) => ({
  model: { account, writes: [], draft: '', adding: false, problem: null },
});

export const updates: UpdatesOf<typeof PluginsShape> = {
  DraftChanged: ({ text }, { model }) =>
    model.adding ? {} : { model: { draft: text, problem: null } },
  AddChosen: (_, { model, props }) => {
    if (model.adding || model.draft.trim() === '') return {};
    const problem = problemOf(model.draft, props.plugins);
    return problem !== null
      ? { model: { problem } }
      : {
          model: { adding: true, problem: null },
          command: add({ account: model.account, source: model.draft.trim() }),
        };
  },
  AddEnded: ({ reason }) => ({
    model:
      reason === null
        ? { adding: false, draft: '', problem: null }
        : { adding: false, problem: reason },
  }),
  ChangeChosen: ({ change: chosen }, { model }) => {
    const writes = writesChosen(model.writes, chosen);
    return writes === null
      ? {}
      : {
          model: { writes },
          command: change({
            account: model.account,
            id: targetOf(chosen),
            change: chosen,
          }),
        };
  },
  ChangeEnded: ({ id, reason }, { model }) => ({
    model: { writes: writesEnded(model.writes, id, reason) },
  }),
  FailureDismissed: ({ id }, { model }) => ({
    model: { writes: writesDismissed(model.writes, id) },
  }),
};
