import { Layer } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import { browser } from '@kestack/auth-toolkit/client/browser';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { CloudUiView } from './actor-cloud-ui/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { sandboxedAppFramesLayer } from './services/app-frames/real/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';
import { deviceHapticsLayer } from './services/haptics/real/index.ts';

const accounts = browser({ url: import.meta.env.VITE_AUTH_URL });

const cloud = new URL(
  import.meta.env.VITE_CLOUD_URL,
  location.origin,
).href.replace(/\/$/, '');

const layer = replicaLayer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      cloudLayer(cloud).pipe(Layer.provide(accounts)),
      connectServerLayer,
      sandboxedAppFramesLayer(cloud),
      deviceHapticsLayer,
      KeyValueStore.layerStorage(() => localStorage),
      accounts,
    ),
  ),
  Layer.provideMerge(ReplicaMemory.layer()),
);

const Connect = View.app(CloudUiView, {
  layer,
  input: () => ({}),
  name: 'Connect',
  attach: [connect()],
});

draw(<Connect />);
