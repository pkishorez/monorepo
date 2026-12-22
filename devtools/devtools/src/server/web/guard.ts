import { Effect } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { CONNECT_PATH, DEVTOOLS_PATH } from '@kestack/devtools-kabuki/devtools';

const DIALS = new Set([CONNECT_PATH, `${DEVTOOLS_PATH}${CONNECT_PATH}`]);

export function guardLive({
  port,
  ownOrigins,
  hosts,
}: {
  readonly port: number;
  readonly ownOrigins: ReadonlyArray<string>;
  readonly hosts: ReadonlyArray<string>;
}) {
  const localHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const remoteHosts = new Set(hosts.map((host) => host.toLowerCase()));
  const allowedOrigins = new Set(ownOrigins);

  return HttpRouter.middleware(
    (app) =>
      HttpServerRequest.HttpServerRequest.use((request) => {
        const host = request.headers.host?.toLowerCase();
        const isLocal = host !== undefined && localHosts.has(host);
        if (!isLocal && (host === undefined || !remoteHosts.has(host))) {
          return Effect.succeed(
            HttpServerResponse.text('Forbidden host.', { status: 403 }),
          );
        }

        const pathname = request.url.split('?', 1)[0] ?? '/';
        if (DIALS.has(pathname)) {
          if (request.method === 'OPTIONS') {
            return Effect.succeed(
              HttpServerResponse.empty({
                status: 204,
                headers: {
                  'access-control-allow-origin': '*',
                  'access-control-allow-methods': 'GET, OPTIONS',
                  'access-control-allow-private-network': 'true',
                },
              }),
            );
          }
          return app;
        }
        if (!isLocal) {
          return Effect.succeed(
            HttpServerResponse.text(
              `Only ${CONNECT_PATH} is served on this host.`,
              { status: 403 },
            ),
          );
        }
        const origin = request.headers.origin;
        if (origin !== undefined && !allowedOrigins.has(origin)) {
          return Effect.succeed(
            HttpServerResponse.text('Forbidden origin.', { status: 403 }),
          );
        }

        return Effect.map(app, (response) =>
          HttpServerResponse.setHeader(
            response,
            'x-content-type-options',
            'nosniff',
          ),
        );
      }),
    { global: true },
  );
}
