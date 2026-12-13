import {
  callingUpdates,
  callingWorkers,
  cancellingUpdates,
  ChatShape,
  failedUpdates,
  idleUpdates,
  init,
  operations,
  recoveringUpdates,
  recoveringWorkers,
  runningUpdates,
  updates,
  waitingUpdates,
  workers,
} from './logic/index.js';

export const Chat = ChatShape.build({
  init,
  on: updates,
  workers,
  operations,
  states: {
    Recovering: { on: recoveringUpdates, workers: recoveringWorkers },
    Idle: { on: idleUpdates },
    Running: { on: runningUpdates },
    Cancelling: { on: cancellingUpdates },
    Waiting: { on: waitingUpdates },
    Calling: { on: callingUpdates, workers: callingWorkers },
    Failed: { on: failedUpdates },
    Gone: {},
  },
});
