import { Effect, Layer } from 'effect';
import {
  KabukiDevtools,
  connect,
  makeLink,
} from '@kestack/devtools-kabuki/app';
import { FakeWorld } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { replicaLayer } from './replica/index.js';
import { workbenchLayer } from './workbench/replica/index.js';
import { Routed } from './routed.js';
import { draw } from './view.js';
import { world } from './world.js';

const link = makeLink();

const storage = Layer.unwrap(
  Effect.map(FakeWorld.Playing, (playing) =>
    playing
      ? ReplicaMemory.layer()
      : ReplicaIdb.layer({ prefix: 'devtools-fake' }),
  ),
);

const DevTools = View.app(Routed, {
  layer: Layer.mergeAll(
    Layer.merge(replicaLayer, workbenchLayer).pipe(
      Layer.provideMerge(world.layer),
      Layer.provideMerge(storage),
    ),
    Router.browser(),
  ),
  input: () => Routed.startAt(),
  name: '@kestack/devtools (fake)',
  attach: [connect({ world, link })],
});

function Faked() {
  return (
    <KabukiDevtools
      runtime={DevTools.useRuntime()}
      world={world}
      link={link}
      storageKey="devtools:devtools"
    >
      <DevTools />
    </KabukiDevtools>
  );
}

draw(<Faked />);
