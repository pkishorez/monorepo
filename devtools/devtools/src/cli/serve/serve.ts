import { createServer, type Server } from 'node:http';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import envPaths from 'env-paths';
import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { NodeHttpServer, NodeServices } from '@effect/platform-node';
import { makeBrowserApplicationLive } from './browser-application.js';
import { MCP_PATH, makeMcpLive } from './mcp.js';
import { makeRequestAccessLive } from './request-access.js';

const HOST = '127.0.0.1';

export const defaultDbPath = path.join(
  envPaths('devtools', { suffix: '' }).data,
  'devtools.sqlite',
);

const UI_ROOT_BESIDE_BUNDLED_CLI = fileURLToPath(
  new URL('../ui/', import.meta.url),
);

export interface Tools<E, R> {
  readonly server: (place: ToolPlace) => Layer.Layer<never, E, R>;
  readonly endpoints: Readonly<Record<string, string>>;
}

export interface ToolPlace {
  readonly db: string;
  readonly url: string;
  readonly origins: ReadonlyArray<string>;
}

type Options<E, R> = {
  readonly tools: Tools<E, R>;
  readonly port: number;
  readonly db: string;
  readonly version: string;
  readonly uiRoot?: string;
  readonly skipUiCheck?: boolean;
  readonly createServer?: () => Server;
};

export function makeDevtoolsServer<E, R>(options: Options<E, R>) {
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
          options.tools.server({
            db: options.db,
            url,
            origins: ownOrigins,
          }),
          makeBrowserApplicationLive({
            uiRoot,
            version: options.version,
            endpoints: {
              ...options.tools.endpoints,
              [MCP_PATH]:
                'MCP over Streamable HTTP: Lotel and Kabuki tools for AI agents.',
            },
          }),
          makeRequestAccessLive({ port: options.port, ownOrigins }),
        ).pipe(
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
