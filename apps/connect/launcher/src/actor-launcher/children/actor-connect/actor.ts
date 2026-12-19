import {
  ConnectShape,
  failedUpdates,
  failedWorkers,
  init,
  runningUpdates,
  startingUpdates,
  workers,
} from './logic/index.ts';

export const Connect = ConnectShape.build({
  init,
  workers,
  states: {
    Starting: { on: startingUpdates },
    Running: { on: runningUpdates },
    Failed: { on: failedUpdates, workers: failedWorkers },
  },
});
