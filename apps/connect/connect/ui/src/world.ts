import { Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Haptics } from '@kestack/plugin-haptics';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { moves } from './actor-connect-ui/moves/index.ts';
import { scenes } from './actor-connect-ui/scenes/index.ts';
import {
  address,
  appFrames,
  cloud,
  CLOUD_FROM_COMPUTERS,
  cloudUi,
  computer,
  downloads,
  launcherLayer,
  macbook,
  net,
  screenEdges,
} from './fakes/index.ts';
import { onCloudUiLayer } from './layer.ts';

export const world = FakeWorld.make(
  [net, cloud, cloudUi, address, appFrames, downloads, screenEdges],
  {
    machines: { [macbook.machine]: computer(macbook.address) },
    scenes,
    moves,
  },
);

const macbookLayer = launcherLayer({
  name: macbook.name,
  address: macbook.launcher,
  cloud: CLOUD_FROM_COMPUTERS,
}).pipe(Layer.provide(world.machine(macbook.machine)));

export const layer = onCloudUiLayer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(macbookLayer, ReplicaMemory.layer(), Haptics.layer),
  ),
  Layer.provideMerge(world.layer),
);
