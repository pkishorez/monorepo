import { Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Haptics } from '@kestack/plugin-haptics';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { moves } from './actor-cloud-ui/moves/index.ts';
import { scenes } from './actor-cloud-ui/scenes/index.ts';
import {
  CLOUD,
  cloud,
  connectPage,
  downloads,
  net,
  page,
  signIn,
} from './fakes/index.ts';
import { replicaLayer } from './replica/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { keptConnectUiCodeLayer } from './services/connect-ui-code/real/index.ts';

export const world = FakeWorld.make(
  [net, signIn, cloud, downloads, connectPage, page],
  { scenes, moves },
);

export const layer = replicaLayer.pipe(
  Layer.provideMerge(Layer.mergeAll(cloudLayer(CLOUD), keptConnectUiCodeLayer)),
  Layer.provideMerge(Layer.merge(ReplicaMemory.layer(), Haptics.layer)),
  Layer.provideMerge(world.layer),
);
