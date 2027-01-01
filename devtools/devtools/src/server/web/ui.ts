import path from 'node:path';
import { Effect, Layer } from 'effect';
import {
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
  HttpStaticServer,
} from 'effect/http';

export const pagePaths: ReadonlyArray<`/${string}`> = ['/'];

const under = (prefixes: ReadonlyArray<string>, pathname: string) =>
  prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

export const isServerPath = (pathname: string) =>
  under(
    [
      '/mcp',
      '/health',
      '/kabuki',
      '/rpc',
      '/browsers',
      '/scenarios',
      '/flows',
      '/__devtools',
    ],
    pathname,
  );

export function uiLive({
  uiRoot,
  version,
  endpoints,
}: {
  readonly uiRoot: string;
  readonly version: string;
  readonly endpoints: Readonly<Record<string, string>>;
}) {
  const indexPath = path.join(uiRoot, 'index.html');
  const indexResponse = HttpServerResponse.file(indexPath, {
    headers: { 'cache-control': 'no-cache' },
  });
  const health = HttpServerResponse.json({
    name: 'devtools',
    version,
    endpoints: {
      '/': 'DevTools, home: the Kabuki apps open now.',
      '/kabuki-apps/:name':
        'DevTools: one Kabuki Session, seen and controlled.',
      ...endpoints,
    },
  });

  const exactRoutes = Layer.mergeAll(
    HttpRouter.add('GET', '/health', health),
    ...pagePaths.map((page) => HttpRouter.add('GET', page, indexResponse)),
  );
  const assets = HttpStaticServer.layer({
    root: path.join(uiRoot, 'assets'),
    prefix: '/assets',
    cacheControl: 'public, max-age=31536000, immutable',
  });
  const browserFallback = HttpRouter.add(
    'GET',
    '/*',
    HttpServerRequest.HttpServerRequest.use((request) => {
      const pathname = request.url.split('?', 1)[0] ?? '/';
      const reserved = isServerPath(pathname) || under(['/assets'], pathname);
      const acceptsHtml =
        request.headers.accept?.includes('text/html') === true;
      return reserved || !acceptsHtml
        ? Effect.succeed(HttpServerResponse.empty({ status: 404 }))
        : indexResponse;
    }),
  );

  return Layer.mergeAll(exactRoutes, assets, browserFallback);
}
