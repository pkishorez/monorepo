import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Page } from './children/actor-page/index.ts';
import {
  buildingUpdates,
  buildingWorkers,
  failedUpdates,
  failedWorkers,
  findingUpdates,
  findingWorkers,
  init,
  keepsPage,
  installingUpdates,
  loadingUpdates,
  loadingWorkers,
  notInstalledUpdates,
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
  children: {
    page: Actor.child(Page, {
      while: keepsPage,
      key: ({ model }) => `${model.tries}`,
      input: ({ model }) => ({ plugin: model.plugin, account: model.account }),
      emits: {
        Kept: ({ url }) => ({ _tag: 'PageKept', url }),
        Updated: ({ url }) => ({ _tag: 'Reframed', url }),
        Missing: ({ why }) => ({ _tag: 'PageMissing', why }),
      },
    }),
  },
  states: {
    Finding: { on: findingUpdates, workers: findingWorkers },
    Building: { on: buildingUpdates, workers: buildingWorkers },
    Installing: { on: installingUpdates },
    NotInstalled: { on: notInstalledUpdates },
    Loading: { on: loadingUpdates, workers: loadingWorkers },
    Shown: { on: shownUpdates },
    Failed: { on: failedUpdates, workers: failedWorkers },
  },
});

export const PluginTabView = View.make(PluginTab, (self) => <Body {...self} />);
