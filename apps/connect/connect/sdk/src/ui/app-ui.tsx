import { useState } from 'react';
import { Layer } from 'effect';
import type { Rpc } from 'effect/rpc';
import type { Socket } from 'effect/socket';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { appUiLayer } from './connection.ts';
import type { AppUiDefinition } from './define.ts';

export function AppUi<Rpcs extends Rpc.Any>({
  definition,
  port,
  sockets,
}: {
  readonly definition: AppUiDefinition<Rpcs>;
  readonly port: Port;
  readonly sockets?: Layer.Layer<Socket.WebSocketConstructor>;
}) {
  const [App] = useState(() => {
    const sdk = appUiLayer(definition.contract, port);
    return definition.app(
      sockets === undefined ? sdk : sdk.pipe(Layer.provide(sockets)),
    );
  });
  return <App />;
}
