import { View } from '@kestack/kabuki/react';
import {
  checkingUpdates,
  checkingWorkers,
  currentUpdates,
  currentWorkers,
  failedUpdates,
  failedWorkers,
  HubUpdateShape,
  init,
  installingUpdates,
  installingWorkers,
  readyUpdates,
  readyWorkers,
  startingUpdates,
  startingWorkers,
  updatingUpdates,
  updatingWorkers,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const HubUpdate = HubUpdateShape.build({
  init,
  workers,
  states: {
    Starting: { on: startingUpdates, workers: startingWorkers },
    Checking: { on: checkingUpdates, workers: checkingWorkers },
    Current: { on: currentUpdates, workers: currentWorkers },
    Installing: { on: installingUpdates, workers: installingWorkers },
    Ready: { on: readyUpdates, workers: readyWorkers },
    Updating: { on: updatingUpdates, workers: updatingWorkers },
    Failed: { on: failedUpdates, workers: failedWorkers },
  },
});

export const HubUpdateView = View.make(HubUpdate, (self) => <Body {...self} />);
