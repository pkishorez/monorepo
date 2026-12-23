import { Layer } from 'effect';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { CloudUiView } from './actor-cloud-ui/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { sandboxedAppFramesLayer } from './services/app-frames/real/index.ts';
import { keptAppCodeLayer } from './services/app-code/real/index.ts';
import { idbAppStorageLayer } from './services/app-storage/real/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';
import { deviceDownloadsLayer } from './services/downloads/real/index.ts';
import { deviceHapticsLayer } from './services/haptics/real/index.ts';
import { pwaNewBuildLayer } from './services/new-build/real/index.ts';
import { deviceScreenEdgesLayer } from './services/screen-edges/real/index.ts';

const accounts = browser({
  url: import.meta.env.VITE_AUTH_URL,
  cache: IDB.bind(browserAccountsTable, {
    database: IDB.database({ databaseName: 'connect-accounts' }),
    mode: 'disposable',
  }).layer,
});

const cloud = new URL(
  import.meta.env.VITE_CLOUD_URL,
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
      pwaNewBuildLayer,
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
