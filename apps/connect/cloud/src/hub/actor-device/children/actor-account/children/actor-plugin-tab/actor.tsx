import { View } from '@kestack/kabuki/react';
import {
  failedUpdates,
  failedWorkers,
  findingUpdates,
  findingWorkers,
  init,
  installingUpdates,
  installingWorkers,
  loadingUpdates,
  loadingWorkers,
  notInstalledUpdates,
  PluginTabShape,
  shownUpdates,
  shownWorkers,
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
    Installing: { on: installingUpdates, workers: installingWorkers },
    NotInstalled: { on: notInstalledUpdates },
    Loading: { on: loadingUpdates, workers: loadingWorkers },
    Shown: { on: shownUpdates, workers: shownWorkers },
    Failed: { on: failedUpdates, workers: failedWorkers },
  },
});

export const PluginTabView = View.make(PluginTab, (self) => <Body {...self} />);
