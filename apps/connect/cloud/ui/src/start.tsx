import { Layer } from 'effect';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { Accounts } from '@kestack/plugin-accounts';
import { Downloads } from '@kestack/plugin-downloads';
import { Haptics } from '@kestack/plugin-haptics';
import { Voice } from '@kestack/plugin-voice';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { platform } from '@kestack/web-platform/plugins';
import { CloudUiView } from './actor-cloud-ui/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { keptConnectUiCodeLayer } from './services/connect-ui-code/real/index.ts';
import { importedConnectUiPageLayer } from './services/connect-ui-page/real/index.ts';
import { devicePageLayer } from './services/page/real/index.ts';

const accounts = Accounts.layer({ url: import.meta.env.VITE_AUTH_URL });

const isReload = 'covered' in document.documentElement.dataset;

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
      importedConnectUiPageLayer,
      devicePageLayer,
      keptConnectUiCodeLayer.pipe(Layer.provideMerge(Downloads.layer)),
      accounts,
      Haptics.layer,
      Voice.layer,
    ),
  ),
  Layer.provideMerge(ReplicaIdb.layer({ prefix: DEVICE.storage })),
);

const Connect = View.app(CloudUiView, {
  layer,
  input: () => ({ startsCovered: !isOnTheWeb || isReload }),
  name: 'Connect',
  attach: [connect()],
});

draw(<Connect />);
