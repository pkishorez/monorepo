import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { replicaLayer } from './replica/index.js';
import { workbenchLayer } from './workbench/replica/index.js';
import { Routed } from './routed.js';
import { devtoolsServerLayer } from './services/devtools-server/real/index.js';
import { draw } from './view.js';
import { workbenchServerLayer } from './workbench/services/workbench-server/real/index.js';

const DevTools = View.app(Routed, {
  layer: Layer.mergeAll(
    Layer.merge(replicaLayer, workbenchLayer).pipe(
      Layer.provideMerge(devtoolsServerLayer(location.origin)),
      Layer.provideMerge(workbenchServerLayer(location.origin)),
      Layer.provideMerge(ReplicaIdb.layer({ prefix: 'devtools' })),
    ),
    Router.browser(),
  ),
  input: () => Routed.startAt(),
  name: '@kestack/devtools',
});

draw(<DevTools />);
