import { Effect, Layer } from 'effect';
import { HttpEffect } from 'effect/http';
import { fakeGuard, signIn as signInFake } from '@kestack/auth-toolkit/fake';
import * as todos from '@kestack/connect-app-todos';
import {
  cloudHandler,
  connectTable,
  servicesLayer,
} from '@kestack/connect-cloud-server';
import {
  cloudLayer,
  keptConnectUiCodeLayer,
  replicaLayer,
} from '@kestack/connect-cloud-ui';
import { FakeWorld } from '@kestack/kabuki/fake';
import { downloads } from '@kestack/plugin-downloads/fake';
import { Haptics } from '@kestack/plugin-haptics';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { Net, net } from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import {
  CLOUD,
  cloud,
  COMPUTERS,
  computers,
  device,
  signIn,
} from './fakes/index.ts';
import type { Computer } from './fakes/index.ts';
import {
  address,
  computer,
  launcherOn,
  page,
  Published,
  published,
  screenEdges,
} from './fakes/parts/index.ts';
import {
  drawHabits,
  drawnInPage,
  drawNotes,
  inPageAppFramesLayer,
} from './page/app-frames.tsx';
import { connectUiInPageLayer } from './page/connect-ui.tsx';
import { scenes } from './scenes/index.ts';

export const world = FakeWorld.make(
  [net, signInFake(), published, address, downloads, screenEdges, page],
  {
    machines: {
      'ada-macbook': computer(COMPUTERS['Ada-MacBook'].address),
      'ada-mini': computer(COMPUTERS['Ada-Mini'].address),
    },
    groups: [signIn, cloud, computers, device],
    scenes,
  },
);

const cloudServerLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const { serve } = yield* Net;
    const { bucket } = yield* Published;
    yield* serve(
      new URL(CLOUD).hostname,
      HttpEffect.fromWebHandler(
        cloudHandler({
          site: CLOUD,
          guardFor: (callers, address) => fakeGuard({ callers, address }),
          services: servicesLayer({
            table: Memory.bind(connectTable).layer,
            bucket,
            production: null,
            site: CLOUD,
          }),
        }),
      ),
    );
  }),
);

const running = (name: Computer) => {
  const { machine, launcher } = COMPUTERS[name];
  return launcherOn({ name, launcher, cloud: CLOUD }).pipe(
    Layer.provide(world.machine(machine)),
  );
};

const deviceLayer = Layer.mergeAll(
  inPageAppFramesLayer({
    official: { todos: drawnInPage(todos.ui), notes: drawNotes },
    local: drawHabits,
  }),
  Layer.succeed(Haptics)({
    support: { _tag: 'Available' },
    play: () => Effect.void,
  }),
  ReplicaMemory.layer(),
);

export const layer = replicaLayer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      cloudLayer(CLOUD),
      keptConnectUiCodeLayer,
      connectUiInPageLayer,
    ),
  ),
  Layer.provideMerge(
    Layer.mergeAll(
      deviceLayer,
      cloudServerLayer,
      running('Ada-MacBook'),
      running('Ada-Mini'),
    ),
  ),
  Layer.provideMerge(world.layer),
);
