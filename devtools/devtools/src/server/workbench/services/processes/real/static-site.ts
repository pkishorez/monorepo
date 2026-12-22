import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { extname, join } from 'node:path';
import { rootCertificates } from 'node:tls';
import { Effect } from 'effect';
import { ProcessFailed } from '../contract/index.js';
import type { StaticSiteAsked } from '../contract/index.js';

const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.map': 'application/json',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const routeFor = (routes: StaticSiteAsked['routes'], path: string) =>
  Object.keys(routes)
    .filter((route) => path === route || path.startsWith(`${route}/`))
    .toSorted((a, b) => b.length - a.length)[0];

const passOn = (
  target: URL,
  ca: ReadonlyArray<string>,
  asked: IncomingMessage,
  answer: ServerResponse,
) => {
  const isSecure = target.protocol === 'https:';
  const passed = (isSecure ? httpsRequest : httpRequest)(
    target,
    {
      method: asked.method,
      headers: { ...asked.headers, host: target.host },
      ...(isSecure ? { ca: [...ca] } : {}),
    },
    (answered) => {
      answer.writeHead(answered.statusCode ?? 502, answered.headers);
      answered.pipe(answer);
    },
  );
  passed.on('error', ({ message }) => {
    if (answer.headersSent) return answer.destroy();
    answer.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    return answer.end(`${target.origin} can’t be reached: ${message}`);
  });
  answer.on('close', () => passed.destroy());
  asked.pipe(passed);
};

const isFile = (path: string) =>
  stat(path).then(
    (found) => found.isFile(),
    () => false,
  );

const sendFile = async (
  files: string,
  pathname: string,
  answer: ServerResponse,
) => {
  const asked = join(files, join('/', decodeURIComponent(pathname)));
  const isThere = await isFile(asked);
  if (!isThere && extname(asked) !== '') {
    answer.writeHead(404).end();
    return;
  }
  const file = isThere ? asked : join(files, 'index.html');
  const bytes = await readFile(file);
  answer.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
  });
  answer.end(bytes);
};

export const serveStaticSite = ({
  files,
  port,
  routes,
  certificate,
}: StaticSiteAsked) =>
  Effect.gen(function* () {
    if (!(yield* Effect.promise(() => isFile(join(files, 'index.html')))))
      return yield* new ProcessFailed({
        message: `There is no index.html in ${files}.`,
      });
    const ca =
      certificate === null
        ? rootCertificates
        : [...rootCertificates, readFileSync(certificate, 'utf8')];
    return yield* Effect.callback<never, ProcessFailed>((resume) => {
      const server = createServer((asked, answer) => {
        const { pathname, search } = new URL(asked.url ?? '/', 'http://site');
        const route = routeFor(routes, pathname);
        const target = route === undefined ? undefined : routes[route];
        if (route !== undefined && target !== undefined) {
          const url = `${target.replace(/\/$/, '')}${pathname.slice(route.length) || '/'}${search}`;
          passOn(new URL(url), ca, asked, answer);
          return;
        }
        sendFile(files, pathname, answer).catch(() => {
          if (!answer.headersSent) answer.writeHead(400);
          answer.end();
        });
      });
      server.once('error', ({ message }) =>
        resume(Effect.fail(new ProcessFailed({ message }))),
      );
      server.listen(port, '127.0.0.1');
      return Effect.promise(
        () =>
          new Promise<void>((resolve) => {
            server.close(() => resolve());
            server.closeAllConnections();
          }),
      );
    });
  });
