import { StrictMode } from 'react';
import type { Rpc } from 'effect/rpc';
import { createRoot } from 'react-dom/client';
import {
  DEVICE_SCRIPT,
  watchKeyboard,
} from '@kestack/web-platform/ui/foundations';
import { HANDSHAKE } from '../../connect/index.ts';
import { AppUi } from './app-ui.tsx';
import type { AppUiDefinition } from '../define.ts';

const isHandshake = (event: MessageEvent) =>
  event.source === window &&
  typeof event.data === 'object' &&
  event.data !== null &&
  (event.data as { readonly _tag?: unknown })._tag === HANDSHAKE &&
  event.ports[0] !== undefined;

const markDevice = () => {
  const script = document.createElement('script');
  script.textContent = DEVICE_SCRIPT;
  document.head.append(script);
};

export const mountAppUi = <Rpcs extends Rpc.Any>(
  definition: AppUiDefinition<Rpcs>,
): void => {
  markDevice();
  watchKeyboard();
  const root = document.createElement('div');
  root.style.height = '100%';
  document.body.append(root);
  const listener = (event: MessageEvent) => {
    const port = event.ports[0];
    if (!isHandshake(event) || port === undefined) return;
    window.removeEventListener('message', listener);
    createRoot(root).render(
      <StrictMode>
        <AppUi
          definition={definition}
          port={port}
          page={document.documentElement}
        />
      </StrictMode>,
    );
  };
  window.addEventListener('message', listener);
};
