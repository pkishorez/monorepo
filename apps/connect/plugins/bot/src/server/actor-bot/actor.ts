import { Actor } from '@kestack/kabuki';
import { Session } from './children/actor-session/index.ts';
import {
  BotShape,
  init,
  openingUpdates,
  openingWorkers,
  openWorkers,
  operations,
  runningOf,
  turnOf,
  updates,
} from './logic/index.ts';

export const Bot = BotShape.build({
  init,
  on: updates,
  operations,
  states: {
    Opening: { on: openingUpdates, workers: openingWorkers },
    Open: {
      workers: openWorkers,
      children: {
        sessions: Actor.child(Session, {
          each: runningOf,
          input: (_, key) => turnOf(key),
          emits: {
            Saved: ({ session }) => ({ _tag: 'SessionSaved', session }),
            Asked: ({ approval }) => ({ _tag: 'ApprovalSaved', approval }),
          },
        }),
      },
    },
  },
});
