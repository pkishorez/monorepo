import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { reorder } from './commands.ts';
import {
  type ComputerListShape,
  idsOf,
  isSameOrder,
  orderedOf,
} from './shared/index.ts';

export const init: InitOf<typeof ComputerListShape> = ({ account }) => ({
  model: { account, order: null, opened: null, failed: null },
});

export const updates: UpdatesOf<typeof ComputerListShape> = {
  ComputerOpened: ({ computer }) => ({ model: { opened: computer } }),
  ComputerClosed: () => ({ model: { opened: null } }),
  Reordered: ({ computers }, self) =>
    isSameOrder(idsOf(orderedOf(self)), computers)
      ? {}
      : {
          model: { order: computers, failed: null },
          command: reorder({ account: self.model.account, computers }),
        },
  ReorderEnded: ({ computers, reason }, { model, props }) => {
    const latest = model.order !== null && isSameOrder(model.order, computers);
    if (!latest) return {};
    if (reason !== null)
      return {
        model: { order: null, failed: reason },
      };
    return isSameOrder(idsOf(props.computers), computers)
      ? { model: { order: null } }
      : {};
  },
  FailureDismissed: () => ({ model: { failed: null } }),
};
