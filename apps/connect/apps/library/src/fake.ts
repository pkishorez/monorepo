import { Context, Effect, Layer, Schema } from 'effect';
import { fakeConnect, fakeDisk } from '@kestack/connect-sdk/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { makeLibraryServer } from './server/library-server.ts';
import type { Outside } from './server/library-server.ts';
import { programs } from './server/services/programs/fake/index.ts';
import { editor } from './server/services/steps/services/editor/fake/index.ts';
import { media } from './server/services/steps/services/media/fake/index.ts';
import { speech } from './server/services/steps/services/speech/fake/index.ts';
import { youtube } from './server/services/steps/services/youtube/fake/index.ts';
import { scenes } from './ui/actor-library/scenes/index.ts';
import { replicaLayer } from './ui/replica/index.ts';

const OnComputers = Context.Reference<Context.Context<Outside> | null>(
  'Library/fake/OnComputers',
  { defaultValue: () => null },
);

const disk = fakeDisk();

const disks = Fake.make({
  name: 'disks',
  state: Schema.Struct({}),
  initial: {},
  controls: {},
  layer: () => disk,
});

const onComputers = Fake.make({
  name: 'on-computers',
  state: Schema.Struct({}),
  initial: {},
  controls: {},
  layer: () => Layer.effect(OnComputers)(Effect.context<Outside>()),
});

const outside = Layer.effectContext(
  Effect.flatMap(OnComputers, (held) =>
    held === null
      ? Effect.die(new Error('The Library runs in its FakeWorld'))
      : Effect.succeed(held),
  ),
);

const connect = fakeConnect({
  server: makeLibraryServer(outside),
  disk: () => disk,
});

export const world = FakeWorld.make(
  [
    disks,
    programs,
    youtube(),
    media(),
    speech(),
    editor(),
    onComputers,
    ...connect.fakes,
  ],
  { scenes },
);

export const layer = replicaLayer.pipe(
  Layer.provideMerge(connect.layer),
  Layer.provideMerge(world.layer),
);
