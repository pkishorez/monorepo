import { Layer } from 'effect';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { RunningFakeApps } from './replica/index.js';
import { Routed } from './routed.js';
import { draw } from './view.js';
import { world } from './world.js';

const DevTools = View.app(Routed, {
  layer: Layer.mergeAll(
    RunningFakeApps.layer.pipe(
      Layer.provideMerge(world.layer),
      Layer.provideMerge(ReplicaMemory.layer()),
    ),
    Router.browser(),
  ),
  input: () => Routed.startAt(),
  name: '@kestack/devtools (fake)',
  attach: [connect({ world })],
});

draw(<DevTools />);
