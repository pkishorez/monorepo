import { Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { connectLayer, fakes } from './fakes/index.ts';
import { moves } from './ui/actor-library/moves/index.ts';
import { scenes } from './ui/actor-library/scenes/index.ts';
import { replicaLayer } from './ui/replica/index.ts';

export const world = FakeWorld.make(fakes, { scenes, moves });

export const layer = replicaLayer.pipe(
  Layer.provideMerge(connectLayer),
  Layer.provideMerge(world.layer),
);
