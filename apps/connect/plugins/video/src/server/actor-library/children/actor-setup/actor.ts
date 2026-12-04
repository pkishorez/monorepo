import { Actor } from '@kestack/kabuki';
import { Studio } from './children/actor-studio/index.ts';
import {
  blockedUpdates,
  checkingUpdates,
  checkingWorkers,
  init,
  readyUpdates,
  SetupShape,
  updates,
  workers,
} from './logic/index.ts';

export const Setup = SetupShape.build({
  init,
  on: updates,
  workers,
  states: {
    Checking: { on: checkingUpdates, workers: checkingWorkers },
    Blocked: { on: blockedUpdates },
    Ready: {
      on: readyUpdates,
      children: { studio: Actor.child(Studio) },
    },
  },
});
