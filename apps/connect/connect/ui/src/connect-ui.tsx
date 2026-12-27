import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Cause, Effect, Layer } from 'effect';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type {
  ConnectUi,
  HANDSHAKE,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { Downloads } from '@kestack/plugin-downloads';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ConnectUiView } from './actor-connect-ui/index.ts';
import { overPortLayer } from './layer.ts';
import { sandboxedAppFramesLayer } from './services/app-frames/real/index.ts';
import { historyBackLayer } from './services/back/real/index.ts';
import { deviceHapticsLayer } from './services/haptics/real/index.ts';
import { deviceScreenEdgesLayer } from './services/screen-edges/real/index.ts';
import styles from './styles.css?inline';

const deviceLayer = Layer.mergeAll(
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
  const Shown = View.app(ConnectUiView, {
    layer: overPortLayer(port).pipe(
      Layer.provideMerge(deviceLayer),
      Layer.tapCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.void
          : Effect.sync(() => onBroken(Cause.squash(cause))),
      ),
    ),
    input: () => ({}),
    name: 'Connect UI',
    startsFresh: true,
    attach: [connect()],
  });
  const removeStyles = mountStyles();
  const root = createRoot(into, {
    identifierPrefix: 'connect-',
    onUncaughtError: onBroken,
  });
  root.render(
    <StrictMode>
      <Shown />
    </StrictMode>,
  );
  return () => {
    root.unmount();
    removeStyles();
  };
};
