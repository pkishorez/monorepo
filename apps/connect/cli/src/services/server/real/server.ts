import { createHash } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  request as httpRequest,
  type ServerResponse,
  STATUS_CODES,
} from 'node:http';
import { connect, type Socket } from 'node:net';
import { Effect } from 'effect';
import { PortFailed, type ServerOptions } from '../contract/index.js';
import {
  ASSETS_DOOR,
  assetsOfPath,
  CALLER_HEADER,
  COMPUTER_PATH,
  KEY_EXPIRED,
  KEY_HEADER,
  pluginHttpOfPath,
  pluginOfPath,
  PROTOCOL,
} from '@kestack/connect-plugin/link';
import type { AssetsAt, PluginHttpAt } from '@kestack/connect-plugin/link';
import { TOKEN_HEADER } from '@kestack/connect-plugin/host';
import { mayReach } from '@kestack/connect-plugin/page';
import {
  fileOfPath,
  isRpcPath,
  REGISTRY_RPC_PATH,
} from '@kestack/connect-registry';
import {
  corsOf,
  type Door,
  doorOf,
  EXPIRED,
  isPreflight,
  keyCheck,
  keysGiven,
  MASTER,
  NEEDS_KEY,
  NOT_REACHED,
  originRefusal,
  pathOf,
  type Refusal,
  withoutKey,
} from './guard.js';
import { MOST_HELD, readFrames } from './frames.js';

const LOCAL = '127.0.0.1';

interface Passed {
  readonly to: { readonly path: string } | { readonly port: number };
  readonly path: string;
  readonly token: string | null;
  readonly caller: string | null;
}

const STARTING: Refusal = {
  status: 503,
  text: 'This Instance is starting; try again shortly',
};

const READS = new Set(['GET', 'HEAD']);

const climbs = (file: string) =>
  file
    .split('/')
    .some((part) => /^(\.|%2e){2}$/i.test(part) || /%2f|%5c|\\/i.test(part));

const assetTargetOf = (
  asset: AssetsAt,
  query: string,
  method: string | undefined,
  options: ServerOptions,
): Passed | Refusal => {
  if (!READS.has(method ?? ''))
    return { status: 405, text: 'Plugin Assets are only read' };
  if (climbs(asset.file)) return { status: 404, text: 'Not found' };
  if (asset.computer !== options.self())
    return { status: 404, text: 'These assets are on another Computer' };
  const route = options.route(asset.plugin, asset.instance, null);
  if (route === null)
    return {
      status: 404,
      text: `This Computer runs no ${asset.plugin}/${asset.instance}`,
    };
  if (route === 'starting') return STARTING;
  return {
    to: { port: route.port },
    path: `${ASSETS_DOOR}${asset.file}${query}`,
    token: route.token,
    caller: null,
  };
};

const httpTargetOf = (
  at: PluginHttpAt,
  query: string,
  options: ServerOptions,
  caller: string | null,
): Passed | Refusal => {
  if (climbs(at.rest)) return { status: 404, text: 'Not found' };
  const route = options.route(at.plugin, at.instance, null);
  if (route === null)
    return {
      status: 404,
      text: `This Computer runs no ${at.plugin}/${at.instance}`,
    };
  if (route === 'starting') return STARTING;
  return {
    to: { port: route.port },
    path: `/http${at.rest}${query}`,
    token: route.token,
    caller,
  };
};

const onComputer = (
  options: ServerOptions,
  path: string,
  caller: string,
): Passed => ({
  to: { path: options.computer() },
  path,
  token: null,
  caller,
});

const keyedTargetOf = (
  url: string | undefined,
  options: ServerOptions,
  caller: string,
): Passed | Refusal => {
  const path = pathOf(url) ?? '';
  const query = (url ?? '').slice(path.length);
  const master = caller === MASTER;
  if (path === COMPUTER_PATH || path === `${COMPUTER_PATH}/`)
    return master
      ? onComputer(options, `${COMPUTER_PATH}${query}`, caller)
      : NOT_REACHED;
  if (isRpcPath(path))
    return master
      ? onComputer(options, `${REGISTRY_RPC_PATH}${query}`, caller)
      : NOT_REACHED;
  const file = fileOfPath(path);
  if (file !== null)
    return master || options.caller(caller).package === file.hash
      ? onComputer(options, `${path}${query}`, caller)
      : NOT_REACHED;
  const asked = pluginOfPath(path);
  if (asked === null) return { status: 404, text: 'Not found' };
  if (!master && !mayReach(caller, options.caller(caller).uses, asked.plugin))
    return NOT_REACHED;
  const route = options.route(asked.plugin, asked.instance, asked.hash);
  if (route === null)
    return {
      status: 404,
      text: `This Computer runs no ${asked.plugin}/${asked.instance} at ${asked.hash}`,
    };
  if (route === 'starting') return STARTING;
  return {
    to: { port: route.port },
    path: `/${asked.door}${query}`,
    token: route.token,
    caller,
  };
};

interface Asked {
  readonly url?: string | undefined;
  readonly method?: string | undefined;
  readonly headers: IncomingMessage['headers'];
}

type Verdict = Passed | Refusal | 'expired';

const verdictOf =
  (options: ServerOptions) =>
  (check: ReturnType<typeof keyCheck>) =>
  async (door: Door, asked: Asked): Promise<Verdict> => {
    const path = pathOf(asked.url) ?? '';
    const query = (asked.url ?? '').slice(path.length);
    if (door === 'asset') {
      const asset = assetsOfPath(path)!;
      return assetTargetOf(asset, query, asked.method, options);
    }
    const given = keysGiven(asked.headers);
    if (door === 'http') {
      const caller = given.length === 0 ? null : await check(given);
      return httpTargetOf(pluginHttpOfPath(path)!, query, options, caller);
    }
    if (given.length === 0) return NEEDS_KEY;
    const caller = await check(given);
    return caller === null
      ? 'expired'
      : keyedTargetOf(asked.url, options, caller);
  };

const answer = (
  response: ServerResponse,
  { status, text }: Refusal,
  cors: Record<string, string> = {},
) => {
  response.writeHead(status, {
    ...cors,
    'content-type': 'text/plain; charset=utf-8',
  });
  response.end(text);
};

const answerRaw = (socket: Socket, { status, text }: Refusal) => {
  const body = Buffer.from(text);
  socket.end(
    `HTTP/1.1 ${status} ${STATUS_CODES[status]}\r\n` +
      `Content-Type: text/plain; charset=utf-8\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n${text}`,
  );
};

const ACCEPT = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const CLOSE_ANSWER = 5_000;

const closeWith = (
  request: IncomingMessage,
  socket: Socket,
  code: number,
  text: string,
) => {
  const key = request.headers['sec-websocket-key'];
  if (typeof key !== 'string')
    return answerRaw(socket, { status: 400, text: 'Not a WebSocket' });
  const offered =
    withoutKey(request.headers['sec-websocket-protocol'])?.split(', ') ?? [];
  const protocol = offered.includes(PROTOCOL) ? PROTOCOL : offered[0];
  const accept = createHash('sha1')
    .update(key + ACCEPT)
    .digest('base64');
  const reason = Buffer.from(text);
  const close = Buffer.alloc(4 + reason.length);
  close[0] = 0x88;
  close[1] = 2 + reason.length;
  close.writeUInt16BE(code, 2);
  reason.copy(close, 4);
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n` +
      (protocol === undefined
        ? ''
        : `Sec-WebSocket-Protocol: ${protocol}\r\n`) +
      '\r\n',
  );
  socket.write(close);
  const cut = setTimeout(() => socket.destroy(), CLOSE_ANSWER);
  socket.once('close', () => clearTimeout(cut));
  let held: Buffer = Buffer.alloc(0);
  const reading = (chunk: Buffer) => {
    const { closed, left } = readFrames(Buffer.concat([held, chunk]));
    held = left;
    if (closed) {
      socket.off('data', reading);
      socket.resume();
      socket.end();
    } else if (held.length > MOST_HELD) socket.destroy();
  };
  socket.on('data', reading);
};

const passedHeaders = (request: IncomingMessage, target: Passed) => {
  const headers = { ...request.headers };
  const protocols = withoutKey(headers['sec-websocket-protocol']);
  if (protocols === undefined) delete headers['sec-websocket-protocol'];
  else headers['sec-websocket-protocol'] = protocols;
  delete headers[KEY_HEADER];
  delete headers[TOKEN_HEADER];
  delete headers[CALLER_HEADER];
  if (target.token !== null) headers[TOKEN_HEADER] = target.token;
  if (target.caller !== null) headers[CALLER_HEADER] = target.caller;
  return headers;
};

const DROPPED = new Set([KEY_HEADER, TOKEN_HEADER, CALLER_HEADER]);

const headOf = (request: IncomingMessage, target: Passed) => {
  const lines = [
    `${request.method} ${target.path} HTTP/${request.httpVersion}`,
  ];
  if (target.token !== null) lines.push(`${TOKEN_HEADER}: ${target.token}`);
  if (target.caller !== null) lines.push(`${CALLER_HEADER}: ${target.caller}`);
  const raw = request.rawHeaders;
  for (let at = 0; at < raw.length; at += 2) {
    const name = raw[at]!;
    const lower = name.toLowerCase();
    if (DROPPED.has(lower)) continue;
    if (lower !== 'sec-websocket-protocol') {
      lines.push(`${name}: ${raw[at + 1]}`);
      continue;
    }
    const protocols = withoutKey(raw[at + 1]);
    if (protocols !== undefined) lines.push(`${name}: ${protocols}`);
  }
  return `${lines.join('\r\n')}\r\n\r\n`;
};

const pass = (
  request: IncomingMessage,
  response: ServerResponse,
  target: Passed,
  cors: Record<string, string>,
) => {
  const upstream = httpRequest(
    {
      ...('port' in target.to
        ? { host: LOCAL, port: target.to.port }
        : { socketPath: target.to.path }),
      path: target.path,
      method: request.method,
      headers: passedHeaders(request, target),
    },
    (answered) => {
      response.writeHead(answered.statusCode ?? 502, {
        ...answered.headers,
        ...cors,
      });
      answered.pipe(response);
    },
  );
  upstream.on('error', () => {
    if (response.headersSent) response.destroy();
    else answer(response, STARTING, cors);
  });
  request.pipe(upstream);
};

const passUpgrade = (
  request: IncomingMessage,
  socket: Socket,
  head: Buffer,
  target: Passed,
  open: Set<Socket>,
) => {
  const upstream =
    'port' in target.to
      ? connect({ host: LOCAL, port: target.to.port })
      : connect({ path: target.to.path });
  open.add(upstream);
  let connected = false;
  upstream.once('connect', () => {
    connected = true;
    upstream.write(headOf(request, target));
    if (head.length > 0) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => {
    if (connected) socket.destroy();
    else answerRaw(socket, STARTING);
  });
  upstream.once('close', () => {
    open.delete(upstream);
    socket.destroy();
  });
  socket.on('error', () => upstream.destroy());
  socket.once('close', () => upstream.destroy());
};

export const listen = (options: ServerOptions) =>
  Effect.acquireRelease(
    Effect.callback<
      { readonly port: number; readonly close: () => void },
      PortFailed
    >((resume) => {
      const verdict = verdictOf(options)(keyCheck(options.keys));
      const corsFor = corsOf(options.origins);
      const refusedOrigin = originRefusal(options.origins);
      const open = new Set<Socket>();
      const listener = createServer((request, response) => {
        const door = doorOf(request.url);
        const cors = corsFor(door, request.headers);
        if (
          isPreflight(door, request.method, request.headers) &&
          'access-control-allow-origin' in cors
        ) {
          response.writeHead(204, cors);
          return response.end();
        }
        const refused = refusedOrigin(door, request.headers.origin);
        if (refused !== null) return answer(response, refused, cors);
        if (door === 'health') {
          response.writeHead(200, {
            ...cors,
            'content-type': 'application/json',
          });
          return response.end('{"ok":true}');
        }
        verdict(door, request).then(
          (target) => {
            if (target === 'expired') return answer(response, EXPIRED, cors);
            if ('status' in target) return answer(response, target, cors);
            pass(request, response, target, cors);
          },
          () => answer(response, { status: 500, text: 'Not answered' }, cors),
        );
      });
      listener.on(
        'upgrade',
        (request: IncomingMessage, socket: Socket, head) => {
          open.add(socket);
          socket.once('close', () => open.delete(socket));
          socket.on('error', () => socket.destroy());
          const door = doorOf(request.url);
          if (door === 'asset')
            return answerRaw(socket, {
              status: 404,
              text: 'Plugin Assets are not served over a WebSocket',
            });
          const refused = refusedOrigin(door, request.headers.origin);
          if (refused !== null) return answerRaw(socket, refused);
          verdict(door, request).then(
            (target) => {
              if (target === 'expired')
                return closeWith(request, socket, KEY_EXPIRED, 'key expired');
              if ('status' in target) return answerRaw(socket, target);
              passUpgrade(request, socket, head, target, open);
            },
            () => socket.destroy(),
          );
        },
      );
      listener.once('error', (error) =>
        resume(
          Effect.fail(
            new PortFailed({
              message: `Could not listen on ${LOCAL}:${options.port}: ${error.message}`,
            }),
          ),
        ),
      );
      listener.listen({ port: options.port, host: LOCAL }, () => {
        const address = listener.address();
        const port =
          typeof address === 'object' && address !== null
            ? address.port
            : options.port;
        resume(
          Effect.succeed({
            port,
            close: () => {
              for (const socket of open) socket.destroy();
              listener.closeAllConnections();
              listener.close();
            },
          }),
        );
      });
    }),
    ({ close }) => Effect.sync(close),
  ).pipe(Effect.map(({ port }) => port));
