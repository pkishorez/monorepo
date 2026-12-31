import { Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { connectLayer, fakes } from './fakes/index.ts';
import { flows } from './ui/actor-library/flows/index.ts';
import { replicaLayer } from './ui/replica/index.ts';

export const world = FakeWorld.make(fakes, { flows });

export const layer = replicaLayer.pipe(
  Layer.provideMerge(connectLayer),
  Layer.provideMerge(world.layer),
);
