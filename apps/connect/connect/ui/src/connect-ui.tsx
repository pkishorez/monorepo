import { Layer } from 'effect';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type {
  ConnectUi,
  HANDSHAKE,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { Downloads } from '@kestack/plugin-downloads';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { drawConnectUi } from './draw.tsx';
import { sandboxedAppFramesLayer } from './services/app-frames/real/index.ts';
import { historyBackLayer } from './services/back/real/index.ts';
import { deviceHapticsLayer } from './services/haptics/real/index.ts';
import { deviceScreenEdgesLayer } from './services/screen-edges/real/index.ts';
import styles from './styles.css?inline';

const device = Layer.mergeAll(
  Downloads.layer,
  ReplicaIdb.layer({ prefix: DEVICE.storage }),
  deviceHapticsLayer,
  deviceScreenEdgesLayer,
  historyBackLayer,
  sandboxedAppFramesLayer,
);

const mountStyles = () => {
  const sheet = document.createElement('style');
  sheet.textContent = styles;
  document.head.append(sheet);
  return () => sheet.remove();
};

export const showConnectUi: ConnectUi[typeof HANDSHAKE] = (
  into,
  port,
  onBroken,
) => {
  const removeStyles = mountStyles();
  const hide = drawConnectUi({ into, port, onBroken, device });
  return () => {
    hide();
    removeStyles();
  };
};
