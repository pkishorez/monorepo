import { Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { kabukiRoutes } from '@kestack/devtools-kabuki/devtools';

import { SHOTS_RPC_PATH, ShotsRpc } from './rpc/shots/contract/index.js';
import { ShotsRpcLive } from './rpc/shots/real/index.js';
import { shotsLayer } from './services/shots/real/index.js';

export interface KabukiServerOptions {
  readonly origins: ReadonlyArray<string>;
  readonly devtools: string;
}

export const kabukiServer = (options: KabukiServerOptions) =>
  Layer.mergeAll(
    kabukiRoutes({ origins: options.origins }),
    RpcServer.layerHttp({
      group: ShotsRpc,
      path: SHOTS_RPC_PATH,
      protocol: 'http',
    }).pipe(
      Layer.provide(ShotsRpcLive),
      Layer.provide(shotsLayer({ devtools: options.devtools })),
      Layer.provide(RpcSerialization.layerNdjson),
    ),
  );

export const kabukiEndpoints: Readonly<Record<string, string>> = {
  '/kabuki/connect':
    'WebSocket a running Kabuki app dials as a Kabuki Session: ?name=&url=&app=. Any origin.',
  '/kabuki/sessions':
    'WebSocket RPC: the live Kabuki Sessions, listed and watched.',
  '/kabuki/session/:name':
    "WebSocket RPC: one Kabuki Session's nine calls, passed to its app.",
  [SHOTS_RPC_PATH]:
    'RPC: plays every Story of a running Kabuki app and saves a picture of each.',
};
