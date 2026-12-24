import { Layer } from 'effect';
import { fakeConnect } from '@kestack/connect-sdk/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import { scenes } from './ui/actor-todos/scenes/index.ts';
import { replicaLayer } from './ui/replica/index.ts';
import { todosServer } from './server/index.ts';

const connect = fakeConnect({ server: todosServer });

export const world = FakeWorld.make(connect.fakes, { scenes });

export const layer = replicaLayer.pipe(
  Layer.provideMerge(connect.layer),
  Layer.provideMerge(world.layer),
);
