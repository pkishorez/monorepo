import { createServer, type Server } from 'node:http';
import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer, NodeServices } from '@effect/platform-node';
import { kabukiRoutes } from '@kestack/devtools-kabuki/devtools';
import { KABUKI_RPC_PATH, KabukiRpc } from './contracts/kabuki/index.js';
import { PROJECTS_RPC_PATH, ProjectsRpc } from './contracts/projects/index.js';
import { makeBrowserApplicationLive } from './http/browser-application.js';
import { MCP_PATH, makeMcpLive } from './http/mcp.js';
import { makeRequestAccessLive } from './http/request-access.js';
import { kabukiTools } from './mcp/kabuki/index.js';
import { KabukiRpcLive } from './rpc/kabuki/index.js';
import { projectsRpcLive } from './rpc/projects/index.js';
import { shotsLayer } from './services/shots/real/index.js';

const HOST = '127.0.0.1';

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
  [PROJECTS_RPC_PATH]:
    'RPC: recent projects, and the worktrees and branches of one.',
  [KABUKI_RPC_PATH]:
    'RPC: plays every Story of a running Kabuki app and saves a picture of each.',
  '/kabuki/connect':
    'WebSocket a running Kabuki app dials as a Kabuki Session: ?name=&url=&app=. Any origin.',
  '/kabuki/sessions':
    'WebSocket RPC: the live Kabuki Sessions, listed and watched.',
  '/kabuki/session/:name':
    "WebSocket RPC: one Kabuki Session's nine calls, passed to its app.",
  [MCP_PATH]: 'MCP over Streamable HTTP: Kabuki tools for AI agents.',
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
  const uiRoot = options.uiRoot ?? UI_ROOT_BESIDE_BUNDLED_CLI;
  const url = `http://${HOST}:${options.port}`;
  const ownOrigins = [url, `http://localhost:${options.port}`];

  return Layer.unwrap(
    Effect.gen(function* () {
      if (options.skipUiCheck !== true) {
        yield* assertBrowserApplication(uiRoot);
      }

      return HttpRouter.serve(
        Layer.mergeAll(
          kabukiRoutes({ origins: ownOrigins }),
          RpcServer.layerHttp({
            group: ProjectsRpc,
            path: PROJECTS_RPC_PATH,
            protocol: 'http',
          }).pipe(
            Layer.provide(
              projectsRpcLive({ recent: options.recent ?? RECENT_PROJECTS }),
            ),
          ),
          Layer.mergeAll(
            RpcServer.layerHttp({
              group: KabukiRpc,
              path: KABUKI_RPC_PATH,
              protocol: 'http',
            }).pipe(Layer.provide(KabukiRpcLive)),
            kabukiTools,
          ).pipe(Layer.provide(shotsLayer({ devtools: url }))),
          makeBrowserApplicationLive({
            uiRoot,
            version: options.version,
            endpoints,
          }),
          makeRequestAccessLive({ port: options.port, ownOrigins }),
        ).pipe(
          Layer.provide(RpcSerialization.layerNdjson),
          Layer.provideMerge(
            makeMcpLive({ version: options.version, ownOrigins }),
          ),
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
    }),
  );
}

const assertBrowserApplication = Effect.fn('assertBrowserApplication')(
  function* (uiRoot: string) {
    const indexPath = path.join(uiRoot, 'index.html');
    const info = yield* Effect.tryPromise({
      try: () => stat(indexPath),
      catch: () =>
        new Error(
          `DevTools UI is missing at ${indexPath}. Reinstall the package or run its full build.`,
        ),
    });
    if (!info.isFile()) {
      return yield* Effect.fail(
        new Error(`DevTools UI entry is not a file: ${indexPath}`),
      );
    }
  },
);
