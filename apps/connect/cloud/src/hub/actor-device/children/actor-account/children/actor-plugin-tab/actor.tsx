import { View } from '@kestack/kabuki/react';
import {
  findingUpdates,
  findingWorkers,
  init,
  loadingUpdates,
  PluginTabShape,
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
    Loading: { on: loadingUpdates },
  },
});

export const PluginTabView = View.make(PluginTab, (self) => <Body {...self} />);
