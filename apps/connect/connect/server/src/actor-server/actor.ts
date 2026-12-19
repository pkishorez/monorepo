import {
  connectingUpdates,
  init,
  onlineUpdates,
  outdatedUpdates,
  ServerShape,
  startingUpdates,
  startingWorkers,
  stoppingUpdates,
  workers,
} from './logic/index.ts';

export const Server = ServerShape.build({
  init,
  workers,
  states: {
    Starting: { on: startingUpdates, workers: startingWorkers },
    Outdated: { on: outdatedUpdates },
    Connecting: { on: connectingUpdates },
    Online: { on: onlineUpdates },
    Stopping: { on: stoppingUpdates },
  },
});
