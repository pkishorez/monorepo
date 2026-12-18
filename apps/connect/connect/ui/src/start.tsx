import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { AppView } from './actor-app/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { forAppUi } from './rpc/for-app-ui/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';

const TODOS = 'http://localhost:14505';

const layer = Layer.merge(replicaLayer, forAppUi(TODOS)).pipe(
  Layer.provideMerge(
    Layer.merge(
      cloudLayer(`${location.origin}/cloud`),
      connectServerLayer(`${location.origin}/connect-server`),
    ),
  ),
  Layer.provideMerge(ReplicaMemory.layer()),
);

const Connect = View.app(AppView, {
  layer,
  input: () => ({ app: TODOS }),
  name: 'Connect',
});

draw(<Connect />);
