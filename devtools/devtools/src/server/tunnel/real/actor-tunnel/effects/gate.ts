import { timingSafeEqual } from 'node:crypto';
import { createServer, request } from 'node:http';
import type { IncomingMessage, OutgoingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pipeline } from 'node:stream';
import type { Duplex } from 'node:stream';
import { Effect } from 'effect';
import { TunnelFailed } from '../../../contract/index.js';
import { KEY } from '../../../shared/index.js';

const COOKIE = 'devtools-tunnel';
const ONLY_HERE = ['mcp'];

const isSame = (given: string, key: string) => {
  const [a, b] = [Buffer.from(given), Buffer.from(key)];
  return a.length === b.length && timingSafeEqual(a, b);
};

const cookieIn = ({ headers }: IncomingMessage) =>
  (headers.cookie ?? '')
    .split(';')
    .map((one) => one.trim().split('='))
    .find(([name]) => name === COOKIE)?.[1] ?? '';

const isOnlyHere = (asked: string) => {
  const pathname = asked.split('?', 1)[0] ?? '';
  if (!pathname.startsWith('/')) return true;
  try {
    const [first = ''] = decodeURIComponent(pathname)
      .split(/[/\\]+/)
      .filter((part) => part !== '' && part !== '.');
    return (
      decodeURIComponent(pathname).includes('..') ||
      ONLY_HERE.includes(first.toLowerCase())
    );
  } catch {
    return true;
  }
};

const isOwnOrigin = ({ headers: { origin, host } }: IncomingMessage) =>
  origin === undefined ||
  (URL.canParse(origin) && new URL(origin).host === host);

const withoutKey = (cookie: string | undefined) =>
  (cookie ?? '')
    .split(';')
    .filter((one) => !one.trim().startsWith(`${COOKIE}=`))
    .join(';');

const headersFor = (
  { headers }: IncomingMessage,
  to: URL,
): OutgoingHttpHeaders => {
  const { cookie, ...others } = headers;
  const left = withoutKey(cookie);
  return {
    ...others,
    host: to.host,
    ...(headers.origin === undefined ? {} : { origin: to.origin }),
    ...(left === '' ? {} : { cookie: left }),
  };
};

export const openGate = ({
  devtools,
  key,
}: {
  readonly devtools: string;
  readonly key: string;
}) =>
  Effect.gen(function* () {
    const to = new URL(devtools);
    const sockets = new Set<Duplex>();
    let usedAt = Date.now();

    const isLetIn = (asked: IncomingMessage) => {
      const isIn =
        isSame(cookieIn(asked), key) &&
        isOwnOrigin(asked) &&
        !isOnlyHere(asked.url ?? '');
      if (isIn) usedAt = Date.now();
      return isIn;
    };

    const passOn = (asked: IncomingMessage) =>
      request({
        host: to.hostname,
        port: to.port,
        method: asked.method,
        path: asked.url,
        headers: headersFor(asked, to),
      });

    const server = createServer((asked, answer) => {
      if (!URL.canParse(asked.url ?? '/', to)) {
        answer.writeHead(400);
        answer.end();
        return;
      }
      const url = new URL(asked.url ?? '/', to);
      const given = url.searchParams.get(KEY);
      if (given !== null && isSame(given, key)) {
        url.searchParams.delete(KEY);
        answer.writeHead(302, {
          location: `${url.pathname.replace(/^\/+/, '/')}${url.search}`,
          'set-cookie': `${COOKIE}=${key}; Path=/; HttpOnly; Secure; SameSite=Lax`,
          'cache-control': 'no-store',
          'referrer-policy': 'no-referrer',
        });
        answer.end();
        return;
      }
      if (!isLetIn(asked)) {
        answer.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
        answer.end('This needs the whole link, with its key.');
        return;
      }
      const passed = passOn(asked);
      passed.on('response', (answered) => {
        answer.writeHead(answered.statusCode ?? 502, answered.headers);
        pipeline(answered, answer, () => undefined);
      });
      passed.on('error', () => {
        if (!answer.headersSent) answer.writeHead(502);
        answer.end();
      });
      answer.on('close', () => passed.destroy());
      asked.pipe(passed);
    });

    server.on('upgrade', (asked, socket, first) => {
      sockets.add(socket);
      socket.once('close', () => sockets.delete(socket));
      socket.on('error', () => socket.destroy());
      if (!isLetIn(asked)) {
        socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
        return;
      }
      const passed = passOn(asked);
      const refuse = () => socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
      passed.on('error', refuse);
      passed.on('response', refuse);
      passed.on('upgrade', ({ rawHeaders }, upstream, before) => {
        const lines = ['HTTP/1.1 101 Switching Protocols'];
        for (let at = 0; at < rawHeaders.length; at += 2)
          lines.push(`${rawHeaders[at]}: ${rawHeaders[at + 1]}`);
        socket.write(`${lines.join('\r\n')}\r\n\r\n`);
        socket.write(before);
        upstream.write(first);
        pipeline(socket, upstream, socket, () => undefined);
      });
      socket.on('close', () => passed.destroy());
      passed.end();
    });

    yield* Effect.acquireRelease(
      Effect.callback<void, TunnelFailed>((resume) => {
        server.once('error', ({ message }) =>
          resume(Effect.fail(new TunnelFailed({ message }))),
        );
        server.listen(0, '127.0.0.1', () => resume(Effect.void));
      }),
      () =>
        Effect.promise(
          () =>
            new Promise<void>((resolve) => {
              server.close(() => resolve());
              server.closeAllConnections();
              sockets.forEach((socket) => socket.destroy());
            }),
        ),
    );
    const { port } = server.address() as AddressInfo;
    return {
      local: `http://127.0.0.1:${port}`,
      unusedFor: Effect.sync(() => Date.now() - usedAt),
    };
  });
