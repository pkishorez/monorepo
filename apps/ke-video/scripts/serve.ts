import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { handleApi } from '../src/web/server/api/index.ts';

/*
 * Serves what `pnpm build` wrote, with no Vite: `/api/*` as under
 * `vite dev`, then a file of `dist/client` if the URL names one, as
 * Cloudflare's assets would (`/x` from `x.html`), then the server's
 * pages from `dist/ssr`. A restart is a build and this, in seconds.
 *
 *   node scripts/serve.ts [--port 5173] [--host]
 */

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: process.env.PORT ?? '5173' },
    host: { type: 'boolean', default: false },
  },
});

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const CLIENT = join(DIST, 'client');

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** The file of `dist/client` a URL's path names, as Cloudflare's assets find it, or nothing. */
const fileOf = async (pathname: string): Promise<string | undefined> => {
  const path = normalize(join(CLIENT, decodeURIComponent(pathname)));
  if (path !== CLIENT && !path.startsWith(CLIENT + sep)) return undefined;
  for (const candidate of [path, `${path}.html`, join(path, 'index.html')]) {
    const found = await stat(candidate).catch(() => null);
    if (found?.isFile()) return candidate;
  }
  return undefined;
};

const sendStatic = (
  request: IncomingMessage,
  response: ServerResponse,
  path: string,
) => {
  response.writeHead(200, {
    'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
    // Vite names every asset by its hash; anything else may change on a build.
    'Cache-Control': path.startsWith(join(CLIENT, 'assets') + sep)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  if (request.method === 'HEAD') return response.end();
  createReadStream(path).pipe(response);
};

/** The Worker's `ASSETS` binding, from `dist/client`: where Start reads the Static Data. */
const ASSETS = {
  fetch: async (request: Request) => {
    const path = await fileOf(new URL(request.url).pathname);
    if (path === undefined) return new Response(null, { status: 404 });
    return new Response(Readable.toWeb(createReadStream(path)) as BodyInit, {
      headers: { 'Content-Type': TYPES[extname(path)] ?? '' },
    });
  },
};

type Worker = {
  readonly fetch: (request: Request, env: unknown) => Promise<Response>;
};
const worker: Worker = (
  await import(pathToFileURL(join(DIST, 'ssr/index.js')).href).catch(() => {
    console.error('No build in dist/: run `pnpm build` first.');
    process.exit(1);
  })
).default;

const toRequest = (request: IncomingMessage): Request => {
  const url = `http://${request.headers.host ?? 'localhost'}${request.url ?? '/'}`;
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers))
    for (const one of [value ?? []].flat()) headers.append(name, one);
  const body =
    request.method === 'GET' || request.method === 'HEAD'
      ? undefined
      : (Readable.toWeb(request) as ReadableStream);
  return new Request(url, {
    method: request.method,
    headers,
    body,
    duplex: 'half',
  } as RequestInit);
};

const sendPage = async (request: IncomingMessage, response: ServerResponse) => {
  const page = await worker.fetch(toRequest(request), { ASSETS });
  const headers: Record<string, string | string[]> = {};
  page.headers.forEach((value, name) => (headers[name] = value));
  const cookies = page.headers.getSetCookie();
  if (cookies.length > 0) headers['set-cookie'] = cookies;
  response.writeHead(page.status, headers);
  if (page.body === null || request.method === 'HEAD') return response.end();
  Readable.fromWeb(page.body as never).pipe(response);
};

const server = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  if (pathname === '/api' || pathname.startsWith('/api/'))
    return handleApi(request, response);
  (async () => {
    const path =
      request.method === 'GET' || request.method === 'HEAD'
        ? await fileOf(pathname)
        : undefined;
    if (path !== undefined) return sendStatic(request, response, path);
    await sendPage(request, response);
  })().catch((error: unknown) => {
    console.error(error);
    if (response.headersSent) return response.destroy();
    response.writeHead(500).end('Server error');
  });
});

const host = values.host ? '0.0.0.0' : '127.0.0.1';
server.listen(Number(values.port), host, () =>
  console.log(
    `ke-video on http://${values.host ? 'localhost' : host}:${values.port}`,
  ),
);
