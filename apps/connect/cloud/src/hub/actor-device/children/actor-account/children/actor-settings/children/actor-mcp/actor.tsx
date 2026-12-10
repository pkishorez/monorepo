import { View } from '@kestack/kabuki/react';
import {
  init,
  listedUpdates,
  loadingUpdates,
  loadingWorkers,
  McpShape,
  unreachableUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Mcp = McpShape.build({
  init,
  on: updates,
  workers,
  states: {
    Loading: { on: loadingUpdates, workers: loadingWorkers },
    Unreachable: { on: unreachableUpdates },
    Listed: { on: listedUpdates },
  },
});

export const McpView = View.make(Mcp, (self) => <Body {...self} />);
