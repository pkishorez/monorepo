import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { RunningFakeApps } from './replica/index.js';
import { Routed } from './routed.js';
import { devtoolsServerLayer } from './services/devtools-server/real/index.js';
import { draw } from './view.js';

const DevTools = View.app(Routed, {
  layer: Layer.mergeAll(
    RunningFakeApps.layer.pipe(
      Layer.provideMerge(devtoolsServerLayer(location.origin)),
      Layer.provideMerge(ReplicaMemory.layer()),
    ),
    Router.browser(),
  ),
  input: () => Routed.startAt(),
  name: '@kestack/devtools',
});

draw(<DevTools />);
