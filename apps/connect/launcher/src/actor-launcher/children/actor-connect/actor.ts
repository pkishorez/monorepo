import {
  ConnectShape,
  failedUpdates,
  failedWorkers,
  init,
  operations,
  runningUpdates,
  startingUpdates,
  workers,
} from './logic/index.ts';

export const Connect = ConnectShape.build({
  init,
  workers,
  operations,
  states: {
    Starting: { on: startingUpdates },
    Running: { on: runningUpdates },
    Failed: { on: failedUpdates, workers: failedWorkers },
  },
});
