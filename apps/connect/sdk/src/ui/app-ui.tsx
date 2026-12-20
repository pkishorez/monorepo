import { useState } from 'react';
import type { Rpc } from 'effect/rpc';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { appUiLayer } from './connection.ts';
import type { AppUiDefinition } from './define.ts';

export function AppUi<Rpcs extends Rpc.Any>({
  definition,
  port,
}: {
  readonly definition: AppUiDefinition<Rpcs>;
  readonly port: Port;
}) {
  const [App] = useState(() =>
    definition.app(appUiLayer(definition.contract, port)),
  );
  return <App />;
}
