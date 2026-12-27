import type { Connections } from './connection.ts';
import { computersSeen } from './known.ts';
import type { Known } from './known.ts';

interface KnownHere extends Known {
  readonly props: { readonly connections: Connections };
}

export const reachable = (seen: KnownHere) =>
  computersSeen(seen).flatMap(({ computerId, status, connect }) =>
    status._tag === 'Online' && connect === seen.props.connections.connectServer
      ? [{ computerId, address: status.address, key: status.key }]
      : [],
  );
