import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Cause, Effect, Layer } from 'effect';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import type { Downloads } from '@kestack/plugin-downloads';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import { watchKeyboard } from '@kestack/web-platform/ui/foundations';
import { ConnectUiView } from './actor-connect-ui/index.ts';
import { overPortLayer } from './layer.ts';
import type { Address } from './services/address/contract/index.ts';
import type { AppFrames } from './services/app-frames/contract/index.ts';
import type { Haptics } from './services/haptics/contract/index.ts';
import type { ScreenEdges } from './services/screen-edges/contract/index.ts';

export type Device =
  | Address
  | AppFrames
  | Downloads
  | Haptics
  | ReplicaStorage
  | ScreenEdges;

export const drawConnectUi = ({
  into,
  port,
  onBroken,
  device,
}: {
  readonly into: HTMLElement;
  readonly port: MessagePort;
  readonly onBroken: (error: unknown) => void;
  readonly device: Layer.Layer<Device>;
}) => {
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
  };
};
