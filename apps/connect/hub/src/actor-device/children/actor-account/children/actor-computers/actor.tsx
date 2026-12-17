import { View } from '@kestack/kabuki/react';
import {
  ComputersShape,
  data,
  init,
  refreshingUpdates,
  refreshingWorkers,
  settledUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({
  init,
  on: updates,
  workers,
  data,
  states: {
    Settled: { on: settledUpdates },
    Refreshing: { on: refreshingUpdates, workers: refreshingWorkers },
  },
});

export const ComputersView = View.make(Computers, (self) => <Body {...self} />);
