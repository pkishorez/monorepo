import { useState } from 'react';
import { Layer } from 'effect';
import type { Rpc } from 'effect/rpc';
import type { Socket } from 'effect/socket';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import type { AppUiDefinition } from '../define.ts';
import { appUiLayer } from './layer.ts';

/** Draws an App's UI, given its port to Connect. */
export function AppUi<Rpcs extends Rpc.Any>({
  definition,
  port,
  page,
  sockets,
}: {
  readonly definition: AppUiDefinition<Rpcs>;
  readonly port: Port;
  /** The element the App fills, which is given its safe areas: `<html>` in a frame. */
  readonly page: HTMLElement;
  /** Opens its connections, in place of the browser's own. */
  readonly sockets?: Layer.Layer<Socket.WebSocketConstructor>;
}) {
  const [App] = useState(() => {
    const sdk = appUiLayer(definition.contract, port, page);
    return definition.app(
      sockets === undefined ? sdk : sdk.pipe(Layer.provide(sockets)),
    );
  });
  return <App />;
}
