import { Layer } from 'effect';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { Accounts } from '@kestack/plugin-accounts';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { platform } from '@kestack/web-platform/plugins';
import { CloudUiView } from './actor-cloud-ui/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { sandboxedAppFramesLayer } from './services/app-frames/real/index.ts';
import { keptAppCodeLayer } from './services/app-code/real/index.ts';
import { idbAppStorageLayer } from './services/app-storage/real/index.ts';
import { historyBackLayer } from './services/back/real/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';
import { deviceDownloadsLayer } from './services/downloads/real/index.ts';
import { deviceHapticsLayer } from './services/haptics/real/index.ts';
import { deviceNewBuildLayer } from './services/new-build/real/index.ts';
import { deviceScreenEdgesLayer } from './services/screen-edges/real/index.ts';

const accounts = Accounts.layer({ url: import.meta.env.VITE_AUTH_URL });

const isOnTheWeb = ['Browser', 'Pwa'].includes(platform()._tag);

const cloud = new URL(
  isOnTheWeb
    ? import.meta.env.VITE_CLOUD_URL
    : import.meta.env.VITE_CLOUD_URL_FOR_APPS,
  location.origin,
).href.replace(/\/$/, '');

const layer = replicaLayer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      cloudLayer(cloud).pipe(Layer.provide(accounts)),
      connectServerLayer,
      sandboxedAppFramesLayer,
      idbAppStorageLayer,
      deviceScreenEdgesLayer,
      historyBackLayer,
      deviceNewBuildLayer,
      keptAppCodeLayer(cloud).pipe(Layer.provideMerge(deviceDownloadsLayer)),
      deviceHapticsLayer,
      accounts,
    ),
  ),
  Layer.provideMerge(ReplicaIdb.layer({ prefix: 'connect' })),
);

const Connect = View.app(CloudUiView, {
  layer,
  input: () => ({}),
  name: 'Connect',
  attach: [connect()],
});

draw(<Connect />);
