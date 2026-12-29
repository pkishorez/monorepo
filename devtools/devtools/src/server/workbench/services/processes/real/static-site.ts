import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream';
import type { Duplex } from 'node:stream';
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

const LOOPBACK = ['127.0.0.1', 'localhost'];

const routeFor = (routes: StaticSiteAsked['routes'], path: string) =>
  Object.keys(routes)
    .filter((route) => path === route || path.startsWith(`${route}/`))
    .toSorted((a, b) => b.length - a.length)[0];

const targetFor = (
  routes: StaticSiteAsked['routes'],
  pathname: string,
  search: string,
) => {
  const route = routeFor(routes, pathname);
  const to = route === undefined ? undefined : routes[route];
  return route === undefined || to === undefined
    ? null
    : new URL(
        `${to.replace(/\/$/, '')}${pathname.slice(route.length) || '/'}${search}`,
      );
};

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

const isOwnPage = (
  { headers: { origin, host } }: IncomingMessage,
  own: string | null,
) => {
  if (origin === undefined || !URL.canParse(origin)) return false;
  const from = new URL(origin);
  return from.host === host && [own, ...LOOPBACK].includes(from.hostname);
};

const passUpgradeOn = (
  target: URL,
  ca: ReadonlyArray<string>,
  asked: IncomingMessage,
  socket: Duplex,
) => {
  const isSecure = target.protocol === 'https:';
  const { origin: _, ...headers } = asked.headers;
  const passed = (isSecure ? httpsRequest : httpRequest)(target, {
    headers: { ...headers, host: target.host },
    ...(isSecure ? { ca: [...ca] } : {}),
  });
  const refuse = () => socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
  passed.on('error', refuse);
  passed.on('response', refuse);
  passed.on('upgrade', ({ rawHeaders }, upstream, first) => {
    const lines = ['HTTP/1.1 101 Switching Protocols'];
    for (let at = 0; at < rawHeaders.length; at += 2)
      lines.push(`${rawHeaders[at]}: ${rawHeaders[at + 1]}`);
    socket.write(`${lines.join('\r\n')}\r\n\r\n`);
    socket.write(first);
    pipeline(socket, upstream, socket, () => undefined);
  });
  socket.on('close', () => passed.destroy());
  passed.end();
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
  const isAsset = isThere && pathname.startsWith('/assets/');
  answer.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': isAsset
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  answer.end(bytes);
};

export const serveStaticSite = ({
  files,
  host,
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
        const target = targetFor(routes, pathname, search);
        if (target !== null) {
          passOn(target, ca, asked, answer);
          return;
        }
        sendFile(files, pathname, answer).catch(() => {
          if (!answer.headersSent) answer.writeHead(400);
          answer.end();
        });
      });
      const sockets = new Set<Duplex>();
      server.on('upgrade', (asked, socket) => {
        sockets.add(socket);
        socket.once('close', () => sockets.delete(socket));
        socket.on('error', () => socket.destroy());
        const { pathname, search } = new URL(asked.url ?? '/', 'http://site');
        const target = targetFor(routes, pathname, search);
        if (target === null || !isOwnPage(asked, host))
          socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
        else passUpgradeOn(target, ca, asked, socket);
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
            sockets.forEach((socket) => socket.destroy());
          }),
      );
    });
  });
