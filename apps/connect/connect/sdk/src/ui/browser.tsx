import { StrictMode } from 'react';
import type { Rpc } from 'effect/rpc';
import { createRoot } from 'react-dom/client';
import { HANDSHAKE } from '../connect/index.ts';
import { AppUi } from './app-ui.tsx';
import type { AppUiDefinition } from './define.ts';

const isHandshake = (event: MessageEvent) =>
  typeof event.data === 'object' &&
  event.data !== null &&
  (event.data as { readonly _tag?: unknown })._tag === HANDSHAKE &&
  event.ports[0] !== undefined;

export const mountAppUi = <Rpcs extends Rpc.Any>(
  definition: AppUiDefinition<Rpcs>,
): void => {
  const root = document.createElement('div');
  root.style.height = '100%';
  document.body.append(root);
  const listener = (event: MessageEvent) => {
    const port = event.ports[0];
    if (!isHandshake(event) || port === undefined) return;
    window.removeEventListener('message', listener);
    createRoot(root).render(
      <StrictMode>
        <AppUi definition={definition} port={port} />
      </StrictMode>,
    );
  };
  window.addEventListener('message', listener);
};
