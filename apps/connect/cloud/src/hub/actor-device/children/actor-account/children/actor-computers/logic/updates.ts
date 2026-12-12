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
    picked: null,
    picking: false,
    writes: [],
    connecting: false,
  },
});

export const updates: UpdatesOf<typeof ComputersShape> = {
  ComputerPicked: ({ computer }, { props }) =>
    computer === null || props.computers.some(({ id }) => id === computer)
      ? { model: { picked: computer, picking: false } }
      : {},
  PickerOpened: ({ open }) => ({ model: { picking: open } }),
  ConnectOpened: ({ open }) => ({
    model: { connecting: open, picking: false },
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
    model: {
      writes: writesEnded(model.writes, id, reason),
      picked:
        reason === null && id === `${model.picked}#remove`
          ? null
          : model.picked,
    },
  }),
  FailureDismissed: ({ id }, { model }) => ({
    model: { writes: writesDismissed(model.writes, id) },
  }),
};
