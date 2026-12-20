import { Effect, Layer } from 'effect';
import { KabukiDevtools, connect } from '@kestack/devtools-kabuki/app';
import { FakeWorld } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { replicaLayer } from './replica/index.js';
import { Routed } from './routed.js';
import { draw } from './view.js';
import { world } from './world.js';

const storage = Layer.unwrap(
  Effect.map(FakeWorld.Playing, (playing) =>
    playing
      ? ReplicaMemory.layer()
      : ReplicaIdb.layer({ prefix: 'devtools-fake' }),
  ),
);

const DevTools = View.app(Routed, {
  layer: Layer.mergeAll(
    replicaLayer.pipe(
      Layer.provideMerge(world.layer),
      Layer.provideMerge(storage),
    ),
    Router.browser(),
  ),
  input: () => Routed.startAt(),
  name: '@kestack/devtools (fake)',
  attach: [connect({ world })],
});

function Faked() {
  return (
    <KabukiDevtools
      runtime={DevTools.useRuntime()}
      world={world}
      storageKey="devtools:devtools"
    >
      <DevTools />
    </KabukiDevtools>
  );
}

draw(<Faked />);
