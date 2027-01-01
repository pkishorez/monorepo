import { createServer, type Server } from 'node:http';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { NodeHttpServer, NodeServices } from '@effect/platform-node';
import {
  kabukiRoutes,
  kabukiSessionsLayer,
} from '@kestack/devtools-kabuki/devtools';
import { MCP_PATH, mcpLive } from './mcp/index.js';
import { tunnelLayer, tunnelTools } from './tunnel/index.js';
import { webLive } from './web/index.js';
import { workbenchRoutes } from './workbench/index.js';

const HOST = '127.0.0.1';

export const devtoolsUrl = (port: number) => `http://${HOST}:${port}`;

const dataFolderForThisUser = () => {
  const dataHome = process.env['XDG_DATA_HOME'];
  return join(
    dataHome !== undefined && isAbsolute(dataHome)
      ? dataHome
      : join(homedir(), '.local', 'share'),
    'kestack',
    'devtools',
  );
};

const uiBesideBundledCli = () =>
  fileURLToPath(new URL('../ui/', import.meta.url));

const endpoints: Readonly<Record<string, string>> = {
  '/kabuki/connect':
    'WebSocket a running Kabuki app dials as a Kabuki Session: ?name=&url=&app=&protocol=. Pages on this computer, the --origin ones, or any with the token.',
  '/kabuki/sessions':
    'WebSocket RPC: the live Kabuki Sessions, listed and watched.',
  '/kabuki/session/:name':
    "WebSocket RPC: one Kabuki Session's calls, passed to its app.",
  '/rpc/workbench':
    'RPC: the projects of the Workbench, their worktrees and apps, starting and stopping them, their logs and their browsers.',
  '/browsers/:id/picture':
    'The page in a browser the Workbench opened, as a live picture (MJPEG).',
  '/browsers/:id/inspector':
    'The same page in Chrome’s own remote view, to use and inspect in a tab.',
  '/scenarios/:run/:file':
    'The picture a Scenario took of a browser after one of its steps.',
  '/flows/:project/:worktree/:app/':
    'An app built on its fakes, to play its flows; /flows lists every one built.',
  [MCP_PATH]: 'MCP over Streamable HTTP: tools for AI agents.',
};

type Options = {
  readonly port: number;
  readonly token?: string | undefined;
  readonly hosts?: ReadonlyArray<string>;
  readonly pageOrigins?: ReadonlyArray<string>;
  readonly evaluate?: boolean;
  readonly version: string;
  readonly uiRoot?: string;
  readonly dataFolder?: string;
  readonly conditions?: ReadonlyArray<string>;
  readonly skipUiCheck?: boolean;
  readonly createServer?: () => Server;
};

export const startRefusal = ({
  hosts = [],
  token,
}: Pick<Options, 'hosts' | 'token'>): string | null =>
  hosts.length > 0 && !token
    ? `DevTools reached at ${hosts.join(', ')} needs a token: start it with --token too.`
    : null;

export function makeDevtoolsServer(options: Options) {
  const url = devtoolsUrl(options.port);
  const ownOrigins = [url, `http://localhost:${options.port}`];
  const refusal = startRefusal(options);
  if (refusal !== null)
    return Layer.effectDiscard(Effect.die(new Error(refusal)));

  return HttpRouter.serve(
    Layer.mergeAll(
      kabukiRoutes({
        ...(options.token ? { token: options.token } : {}),
        evaluate: options.evaluate ?? true,
        origins: ownOrigins,
        pageOrigins: options.pageOrigins ?? [],
        addressOf: (name) => `${url}/kabuki-apps/${encodeURIComponent(name)}`,
      }),
      workbenchRoutes({
        dataFolder: options.dataFolder ?? dataFolderForThisUser(),
        conditions: options.conditions ?? [],
        devtools: url,
        token: options.token || null,
        evaluate: options.evaluate ?? true,
        wifiPort: options.port + 1,
      }),
      tunnelTools,
      webLive({
        port: options.port,
        hosts: options.hosts ?? [],
        ownOrigins,
        uiRoot: options.uiRoot ?? uiBesideBundledCli(),
        skipUiCheck: options.skipUiCheck ?? false,
        version: options.version,
        endpoints,
      }),
    ).pipe(
      Layer.provide(tunnelLayer({ devtools: url })),
      Layer.provideMerge(mcpLive({ version: options.version, ownOrigins })),
      Layer.provideMerge(kabukiSessionsLayer),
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
