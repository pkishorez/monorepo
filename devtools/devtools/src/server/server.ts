import { createServer, type Server } from 'node:http';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcSerialization } from 'effect/rpc';
import { NodeHttpServer, NodeServices } from '@effect/platform-node';
import { kabukiRoutes } from '@kestack/devtools-kabuki/devtools';
import { MCP_PATH, mcpLive } from './mcp/index.js';
import { RPC_PATH } from './rpc/contract/index.js';
import { rpcLive } from './rpc/index.js';
import { shotsLayer } from './services/shots/real/index.js';
import { webLive } from './web/index.js';

const HOST = '127.0.0.1';

export const devtoolsUrl = (port: number) => `http://${HOST}:${port}`;

const UI_ROOT_BESIDE_BUNDLED_CLI = fileURLToPath(
  new URL('../ui/', import.meta.url),
);

const RECENT_PROJECTS = path.join(
  homedir(),
  '.config',
  'kestack-devtools',
  'projects.json',
);

const endpoints: Readonly<Record<string, string>> = {
  [RPC_PATH]:
    'RPC: recent projects and the worktrees and branches of one, and saving a picture of every Story of a running Kabuki app.',
  '/kabuki/connect':
    'WebSocket a running Kabuki app dials as a Kabuki Session: ?name=&url=&app=. Any origin.',
  '/kabuki/sessions':
    'WebSocket RPC: the live Kabuki Sessions, listed and watched.',
  '/kabuki/session/:name':
    "WebSocket RPC: one Kabuki Session's nine calls, passed to its app.",
  [MCP_PATH]: 'MCP over Streamable HTTP: tools for AI agents.',
};

type Options = {
  readonly port: number;
  readonly recent?: string;
  readonly version: string;
  readonly uiRoot?: string;
  readonly skipUiCheck?: boolean;
  readonly createServer?: () => Server;
};

export function makeDevtoolsServer(options: Options) {
  const url = devtoolsUrl(options.port);
  const ownOrigins = [url, `http://localhost:${options.port}`];

  return HttpRouter.serve(
    Layer.mergeAll(
      rpcLive({ recent: options.recent ?? RECENT_PROJECTS }),
      kabukiRoutes({ origins: ownOrigins }),
      webLive({
        port: options.port,
        ownOrigins,
        uiRoot: options.uiRoot ?? UI_ROOT_BESIDE_BUNDLED_CLI,
        skipUiCheck: options.skipUiCheck ?? false,
        version: options.version,
        endpoints,
      }),
    ).pipe(
      Layer.provideMerge(mcpLive({ version: options.version, ownOrigins })),
      Layer.provide(shotsLayer({ devtools: url })),
      Layer.provide(RpcSerialization.layerNdjson),
    ),
  ).pipe(
    Layer.provide(
      NodeHttpServer.layer(options.createServer ?? createServer, {
        host: HOST,
        port: options.port,
        disablePreemptiveShutdown: true,
      }),
    ),
    Layer.provide(NodeServices.layer),
  );
}
