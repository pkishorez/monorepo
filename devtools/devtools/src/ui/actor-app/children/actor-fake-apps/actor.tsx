import { View } from '@kestack/kabuki/react';
import {
  FakeAppsShape,
  building,
  buildingWorkers,
  choosing,
  failed,
  idle,
  init,
  reads,
  updates,
} from './logic/index.js';
import { Body, Start } from './view/index.js';

export const FakeApps = FakeAppsShape.build({
  init,
  on: updates,
  data: reads,
  states: {
    Idle: { on: idle },
    Choosing: { on: choosing },
    Building: { on: building, workers: buildingWorkers },
    Failed: { on: failed },
  },
});

export const FakeAppsView = View.make(FakeApps, (self) => <Body {...self} />);

export const StartDock = View.make(FakeApps, (self) => <Start {...self} />);
