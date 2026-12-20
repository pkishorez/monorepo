import { Layer } from 'effect';
import { browser } from '@kestack/auth-toolkit/client/browser';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { AppView } from './actor-app/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';

const accounts = browser({ url: import.meta.env.VITE_AUTH_URL });

const layer = replicaLayer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      cloudLayer(`${location.origin}/cloud`).pipe(Layer.provide(accounts)),
      connectServerLayer,
      accounts,
    ),
  ),
  Layer.provideMerge(ReplicaMemory.layer()),
);

const Connect = View.app(AppView, {
  layer,
  input: () => ({}),
  name: 'Connect',
});

draw(<Connect />);
