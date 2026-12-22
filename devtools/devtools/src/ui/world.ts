import { FakeWorld } from '@kestack/kabuki/fake';
import { scenes } from './actor-app/scenes/index.js';
import { devtoolsServer } from './services/devtools-server/fake/index.js';
import { workbenchServer } from './workbench/services/workbench-server/fake/index.js';

export const world = FakeWorld.make([devtoolsServer, workbenchServer], {
  scenes,
});
