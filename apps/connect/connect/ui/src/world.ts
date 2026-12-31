import { Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Haptics } from '@kestack/plugin-haptics';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { flows } from './actor-connect-ui/flows/index.ts';
import { moves } from './actor-connect-ui/moves/index.ts';
import { scenes } from './actor-connect-ui/scenes/index.ts';
import {
  address,
  appFrames,
  cardFrames,
  cloud,
  CLOUD_FROM_COMPUTERS,
  cloudUi,
  computer,
  downloads,
  launcherLayer,
  macbook,
  net,
  screenEdges,
  studio,
} from './fakes/index.ts';
import { onCloudUiLayer } from './layer.ts';

export const world = FakeWorld.make(
  [net, cloud, cloudUi, address, appFrames, cardFrames, downloads, screenEdges],
  {
    machines: {
      [macbook.machine]: computer(macbook),
      [studio.machine]: computer(studio),
    },
    scenes,
    moves,
    flows,
  },
);

const computerLayer = (one: typeof macbook) =>
  launcherLayer({ ...one, cloud: CLOUD_FROM_COMPUTERS }).pipe(
    Layer.provide(world.machine(one.machine)),
  );

export const layer = onCloudUiLayer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      computerLayer(macbook),
      computerLayer(studio),
      ReplicaMemory.layer(),
      Haptics.layer,
    ),
  ),
  Layer.provideMerge(world.layer),
);
