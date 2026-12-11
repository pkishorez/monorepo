import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  targetOf,
  writesChosen,
  writesDismissed,
  writesEnded,
} from '../../../logic/shared/index.ts';
import { change, keepGrouping } from './commands.ts';
import type { ComputersShape } from './shared/index.ts';

export const init: InitOf<typeof ComputersShape> = ({ account }) => ({
  model: { account, grouping: null, writes: [], connecting: false },
});

export const updates: UpdatesOf<typeof ComputersShape> = {
  GroupingChosen: ({ grouping }, { model }) => ({
    model: { grouping },
    command: keepGrouping({ account: model.account, grouping }),
  }),
  ConnectOpened: ({ open }) => ({ model: { connecting: open } }),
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
