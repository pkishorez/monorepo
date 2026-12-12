import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  targetOf,
  writesChosen,
  writesDismissed,
  writesEnded,
} from '../../../logic/shared/index.ts';
import { change } from './commands.ts';
import type { ComputersShape } from './shared/index.ts';

export const init: InitOf<typeof ComputersShape> = ({ account }) => ({
  model: {
    account,
    opened: null,
    awaiting: false,
    writes: [],
    connecting: false,
  },
});

export const updates: UpdatesOf<typeof ComputersShape> = {
  ComputerOpened: ({ computer }, { props }) =>
    props.computers.some(({ id }) => id === computer)
      ? { model: { opened: computer } }
      : {},
  ComputerClosed: () => ({ model: { opened: null } }),
  Waited: () => ({ model: { awaiting: true, opened: null } }),
  Arrived: ({ computer }, { model }) =>
    model.awaiting
      ? { model: { awaiting: false, opened: computer, connecting: false } }
      : {},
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
    model: {
      writes: writesEnded(model.writes, id, reason),
      opened:
        reason === null && id === `${model.opened}#remove`
          ? null
          : model.opened,
    },
  }),
  FailureDismissed: ({ id }, { model }) => ({
    model: { writes: writesDismissed(model.writes, id) },
  }),
};
