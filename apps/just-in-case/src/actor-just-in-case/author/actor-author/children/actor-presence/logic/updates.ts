import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { setWait } from './commands.ts';
import { waitOf, type PresenceShape } from './shared/index.ts';

export const init: InitOf<typeof PresenceShape> = ({ account }) => ({
  model: { account, changing: false, problem: null },
});

export const updates: UpdatesOf<typeof PresenceShape> = {
  WaitChosen: ({ waitDays }, self) =>
    self.model.changing || waitOf(self) === waitDays
      ? {}
      : {
          model: { changing: true, problem: null },
          command: setWait({ account: self.model.account, waitDays }),
        },
  WaitEnded: ({ failed }) => ({ model: { changing: false, problem: failed } }),
};
