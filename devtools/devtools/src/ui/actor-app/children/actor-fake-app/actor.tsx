import { View } from '@kestack/kabuki/react';
import {
  FakeAppShape,
  failed,
  init,
  reads,
  rebuilding,
  rebuildingWorkers,
  running,
  stopping,
  updates,
} from './logic/index.js';
import { Body } from './view/index.js';

export const FakeApp = FakeAppShape.build({
  init,
  on: updates,
  data: reads,
  states: {
    Running: { on: running },
    Rebuilding: { on: rebuilding, workers: rebuildingWorkers },
    Failed: { on: failed },
    Stopping: { on: stopping },
  },
});

export const FakeAppView = View.make(FakeApp, (self) => <Body {...self} />);
