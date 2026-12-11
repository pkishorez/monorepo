import { View } from '@kestack/kabuki/react';
import {
  failedUpdates,
  failedWorkers,
  findingUpdates,
  findingWorkers,
  init,
  loadingUpdates,
  loadingWorkers,
  PluginTabShape,
  shownUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const PluginTab = PluginTabShape.build({
  init,
  on: updates,
  workers,
  states: {
    Finding: { on: findingUpdates, workers: findingWorkers },
    Loading: { on: loadingUpdates, workers: loadingWorkers },
    Shown: { on: shownUpdates },
    Failed: { on: failedUpdates, workers: failedWorkers },
  },
});

export const PluginTabView = View.make(PluginTab, (self) => <Body {...self} />);
