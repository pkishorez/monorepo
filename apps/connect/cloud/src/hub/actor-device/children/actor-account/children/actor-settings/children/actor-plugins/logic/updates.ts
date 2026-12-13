import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  targetOf,
  writesChosen,
  writesDismissed,
  writesEnded,
} from '../../../../../logic/shared/index.ts';
import { accept, change } from './commands.ts';
import { type PluginsShape, reviewOf } from './shared/index.ts';

export const init: InitOf<typeof PluginsShape> = ({ account }) => ({
  model: { account, writes: [], reviewing: null },
});

export const updates: UpdatesOf<typeof PluginsShape> = {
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
  ReviewChosen: ({ plugin }) => ({ model: { reviewing: plugin } }),
  ReviewAllowed: (_, self) => {
    const review = reviewOf(self);
    return review === null
      ? { model: { reviewing: null } }
      : {
          model: { reviewing: null },
          command: accept({
            account: self.model.account,
            plugin: review.plugin,
            permissions: review.permissions,
          }),
        };
  },
  ReviewLeft: () => ({ model: { reviewing: null } }),
};
