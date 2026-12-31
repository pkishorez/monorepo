import { Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Router } from '@kestack/kabuki/react/routing';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { flows } from './actor-app/flows/index.js';
import { replicaLayer } from './replica/index.js';
import { devtoolsServer } from './services/devtools-server/fake/index.js';
import { workbenchLayer } from './workbench/replica/index.js';
import { workbenchServer } from './workbench/services/workbench-server/fake/index.js';

export const world = FakeWorld.make([devtoolsServer, workbenchServer], {
  flows,
});

export const layer = Layer.mergeAll(
  Layer.merge(replicaLayer, workbenchLayer).pipe(
    Layer.provideMerge(world.layer),
    Layer.provideMerge(ReplicaMemory.layer()),
  ),
  Router.browser(),
);
