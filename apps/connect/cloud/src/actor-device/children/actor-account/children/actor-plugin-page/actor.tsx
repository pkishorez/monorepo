import { View } from '@kestack/kabuki/react';
import {
  findingUpdates,
  findingWorkers,
  init,
  loadingUpdates,
  PluginPageShape,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const PluginPage = PluginPageShape.build({
  init,
  states: {
    Finding: { on: findingUpdates, workers: findingWorkers },
    Loading: { on: loadingUpdates },
  },
});

export const PluginPageView = View.make(PluginPage, (self) => (
  <Body {...self} />
));
