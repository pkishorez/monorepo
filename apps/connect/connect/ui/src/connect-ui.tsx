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
import { Haptics } from '@kestack/plugin-haptics';
import { Voice } from '@kestack/plugin-voice';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { watchKeyboard } from '@kestack/web-platform/ui/foundations';
import { ConnectUiView } from './actor-connect-ui/index.ts';
import { overPortLayer } from './layer.ts';
import { HapticsOn } from './replica/index.ts';
import { browserAddressLayer } from './services/address/real/index.ts';
import { sandboxedAppFramesLayer } from './services/app-frames/real/index.ts';
import { sandboxedCardFramesLayer } from './services/card-frames/real/index.ts';
import { devicePointerLayer } from './services/pointer/real/index.ts';
import { deviceScreenEdgesLayer } from './services/screen-edges/real/index.ts';
import styles from './styles.css?inline';

const device = Layer.mergeAll(
  browserAddressLayer,
  Downloads.layer,
  Haptics.layerWith({ isOn: HapticsOn.effect.snapshot }).pipe(
    Layer.provide(HapticsOn.layer),
  ),
  devicePointerLayer,
  deviceScreenEdgesLayer,
  sandboxedAppFramesLayer,
  sandboxedCardFramesLayer,
  Voice.layer,
).pipe(Layer.provideMerge(ReplicaIdb.layer({ prefix: DEVICE.storage })));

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
  const Shown = View.app(ConnectUiView, {
    layer: overPortLayer(port).pipe(
      Layer.provideMerge(device),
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
  const unwatch = watchKeyboard();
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
    unwatch();
    removeStyles();
  };
};
