import { View } from '@kestack/kabuki/react';
import {
  findingUpdates,
  findingWorkers,
  init,
  loadingUpdates,
  PluginTabShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const PluginTab = PluginTabShape.build({
  init,
  on: updates,
  states: {
    Finding: { on: findingUpdates, workers: findingWorkers },
    Loading: { on: loadingUpdates },
  },
});

export const PluginTabView = View.make(PluginTab, (self) => <Body {...self} />);
