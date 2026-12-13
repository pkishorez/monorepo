import {
  checkingUpdates,
  checkingWorkers,
  failedUpdates,
  init,
  installedUpdates,
  installedWorkers,
  installingUpdates,
  installingWorkers,
  newerUpdates,
  PageShape,
  recoveringUpdates,
  recoveringWorkers,
  updatingUpdates,
  updatingWorkers,
  workers,
} from './logic/index.ts';

export const Page = PageShape.build({
  init,
  workers,
  states: {
    Recovering: { on: recoveringUpdates, workers: recoveringWorkers },
    Installing: { on: installingUpdates, workers: installingWorkers },
    Installed: { on: installedUpdates, workers: installedWorkers },
    Checking: { on: checkingUpdates, workers: checkingWorkers },
    Newer: { on: newerUpdates },
    Updating: { on: updatingUpdates, workers: updatingWorkers },
    Failed: { on: failedUpdates },
  },
});
