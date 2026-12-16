import { createReadStream, existsSync, statSync } from 'node:fs';
import {
  createServer,
  type IncomingMessage,
  request as httpRequest,
  type ServerResponse,
} from 'node:http';
import { join } from 'node:path';
import { Duration, Effect, Fiber, Stream } from 'effect';
import { HEALTH } from '@kestack/connect-cloud-contract/forward';
import { TOKEN_HEADER } from '@kestack/connect-plugin-contract/server';
import {
  EVERY_PLUGIN,
  LIVE_BEAT,
  LIVE_EMPTY,
  LIVE_TYPE,
  liveLine,
} from '@kestack/connect-cloud-contract/live';
import {
  contentTypeOf,
  ICON_FILE,
  UI_CSS_FILE,
  UI_FILE,
} from '@kestack/connect-plugin-contract/package';
import {
  PortFailed,
  type Route,
  type ServerOptions,
} from '../contract/index.js';
import {
  type Asked,
  askedOf,
  decodedOf,
  isSigned,
  NOT_FOUND,
  type Refusal,
  SIGNATURE_HEADER,
  STARTING,
  UNSIGNED,
} from './guard.js';
import { UI_PAGE, UI_PAGE_HTML } from '../../build/contract/index.js';
import type { Forwarded } from '../contract/index.js';

const unanswered: Forwarded = async () =>
  new Response('Not found', { status: 404 });

const LOCAL = '127.0.0.1';

const READS = new Set(['GET', 'HEAD']);

const DROPPED = new Set([SIGNATURE_HEADER, TOKEN_HEADER]);

const UI_FILES: Readonly<Record<string, string>> = {
  [`/ui/${UI_FILE}`]: UI_FILE,
  [`/ui/${UI_CSS_FILE}`]: UI_CSS_FILE,
};

const ASSETS = '/ui/assets/';

const PAGE = `/ui/${UI_PAGE}`;

const RANGE = /^bytes=(\d*)-(\d*)$/;

const refuse = (response: ServerResponse, { status, text }: Refusal) => {
  response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  response.end(text);
};

const uiFileOf = (folder: string, rest: string): string | null => {
  const named = UI_FILES[rest];
  if (named !== undefined) return join(folder, named);
  if (!rest.startsWith(ASSETS)) return null;
  const parts = rest.slice(ASSETS.length).split('/').map(decodedOf);
  if (
    parts.some(
      (part) =>
        part === null ||
        part === '' ||
        part === '.' ||
        part === '..' ||
        /[/\\]/.test(part),
    )
  )
    return null;
  const safe = parts as ReadonlyArray<string>;
  const inAssets = join(folder, 'assets', ...safe);
  if (existsSync(inAssets)) return inAssets;
  return safe.length === 1 && safe[0] === ICON_FILE
    ? join(folder, ICON_FILE)
    : null;
};

const servePage = (request: IncomingMessage, response: ServerResponse) => {
  const page = Buffer.from(UI_PAGE_HTML);
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'content-length': String(page.byteLength),
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
  });
  response.end(request.method === 'HEAD' ? undefined : page);
};

const rangeOf = (header: string | undefined, size: number) => {
  const found = header === undefined ? null : RANGE.exec(header.trim());
  if (found === null) return null;
  const [, from = '', to = ''] = found;
  if (from === '' && to === '') return 'unsatisfiable';
  const start = from === '' ? Math.max(size - Number(to), 0) : Number(from);
  const end =
    from === '' || to === '' ? size - 1 : Math.min(Number(to), size - 1);
  return start > end || start >= size ? 'unsatisfiable' : { start, end };
};

const serveFile = (
  request: IncomingMessage,
  response: ServerResponse,
  file: string,
) => {
  const stat = existsSync(file) ? statSync(file) : null;
  if (stat === null || !stat.isFile()) return refuse(response, NOT_FOUND);
  const size = stat.size;
  const headers = {
    'content-type': contentTypeOf(file),
    'accept-ranges': 'bytes',
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
  };
  const range =
    request.method === 'GET' ? rangeOf(request.headers.range, size) : null;
  if (range === 'unsatisfiable') {
    response.writeHead(416, { ...headers, 'content-range': `bytes */${size}` });
    return response.end();
  }
  const { start, end } = range ?? { start: 0, end: size - 1 };
  response.writeHead(range === null ? 200 : 206, {
    ...headers,
    'content-length': String(Math.max(end - start + 1, 0)),
    ...(range === null
      ? {}
      : { 'content-range': `bytes ${start}-${end}/${size}` }),
  });
  if (request.method === 'HEAD' || size === 0) return response.end();
  const stream = createReadStream(file, { start, end });
  stream.on('error', () => response.destroy());
  stream.pipe(response);
};

const passedHeaders = (request: IncomingMessage, token: string) => {
  const headers: Record<string, string | ReadonlyArray<string> | undefined> =
    {};
  for (const [name, value] of Object.entries(request.headers))
    if (!DROPPED.has(name)) headers[name] = value;
  headers[TOKEN_HEADER] = token;
  return headers;
};

const pass = (
  request: IncomingMessage,
  response: ServerResponse,
  asked: Asked,
  process: NonNullable<Route['process']>,
) => {
  const upstream = httpRequest(
    {
      host: LOCAL,
      port: process.port,
      path: `${asked.rest}${asked.query}`,
      method: request.method,
      headers: passedHeaders(request, process.token) as never,
    },
    (answered) => {
      response.writeHead(answered.statusCode ?? 502, answered.headers);
      answered.pipe(response);
    },
  );
  upstream.on('error', () => {
    if (response.headersSent) response.destroy();
    else refuse(response, STARTING);
  });
  response.on('close', () => {
    if (!response.writableFinished) upstream.destroy();
  });
  request.pipe(upstream);
};

const followLive = (
  options: ServerOptions,
  response: ServerResponse,
  plugin: string,
) => {
  response.writeHead(200, {
    'content-type': LIVE_TYPE,
    'cache-control': 'no-store, no-transform',
  });
  const following = Effect.runFork(
    Stream.merge(
      Stream.map(options.live(plugin), liveLine),
      Stream.map(Stream.tick(Duration.millis(LIVE_BEAT)), () => LIVE_EMPTY),
    ).pipe(
      Stream.runForEach((line) => Effect.sync(() => void response.write(line))),
      Effect.ensuring(Effect.sync(() => response.end())),
    ),
  );
  response.on('close', () => Effect.runFork(Fiber.interrupt(following)));
};

const bodyOf = (request: IncomingMessage) =>
  new Promise<Buffer>((resolve, reject) => {
    const parts: Array<Buffer> = [];
    request.on('data', (part: Buffer) => parts.push(part));
    request.on('end', () => resolve(Buffer.concat(parts)));
    request.on('error', reject);
  });

const answerForwarded = async (
  forwarded: Forwarded,
  request: IncomingMessage,
  response: ServerResponse,
  url: string,
) => {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers))
    if (!DROPPED.has(name) && value !== undefined)
      headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  const aborted = new AbortController();
  response.on('close', () => aborted.abort());
  const answered = await forwarded(
    new Request(`http://${LOCAL}${url}`, {
      method: 'POST',
      headers,
      body: new Uint8Array(await bodyOf(request)),
      signal: aborted.signal,
    }),
  );
  const sent: Record<string, string> = {};
  answered.headers.forEach((value, name) => {
    sent[name] = value;
  });
  response.writeHead(answered.status, sent);
  if (answered.body === null) return response.end();
  const reader = answered.body.getReader();
  response.on('close', () => void reader.cancel().catch(() => undefined));
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return response.end();
    response.write(value);
  }
};

const answer = async (
  options: ServerOptions,
  forwarded: Forwarded,
  request: IncomingMessage,
  response: ServerResponse,
) => {
  const url = request.url ?? '';
  const method = request.method ?? 'GET';
  if (url === HEALTH && READS.has(method)) {
    response.writeHead(200, { 'content-type': 'application/json' });
    return response.end('{"ok":true}');
  }
  const asked = askedOf(url);
  const signed =
    asked !== null &&
    (await isSigned({
      keys: options.keys(),
      computer: options.computer(),
      method,
      url,
      plugin: asked.plugin,
      header: request.headers[SIGNATURE_HEADER],
      now: (options.now ?? Date.now)(),
    }));
  if (asked === null || !signed) return refuse(response, UNSIGNED);
  if (asked.door === 'restart') {
    if (method !== 'POST')
      return refuse(response, { status: 405, text: 'A restart is a POST' });
    await Effect.runPromise(options.restart(asked.plugin));
    response.writeHead(202);
    return response.end();
  }
  if (asked.door === 'live')
    return method === 'POST'
      ? followLive(options, response, asked.plugin)
      : refuse(response, { status: 405, text: 'A live line is a POST' });
  if (asked.door === 'report') {
    if (asked.plugin !== EVERY_PLUGIN) return refuse(response, NOT_FOUND);
    if (method !== 'POST')
      return refuse(response, { status: 405, text: 'A report is a POST' });
    await Effect.runPromise(options.report);
    response.writeHead(202);
    return response.end();
  }
  if (
    asked.door === 'agents' ||
    asked.door === 'chats' ||
    asked.door === 'update'
  ) {
    if (asked.plugin !== EVERY_PLUGIN) return refuse(response, NOT_FOUND);
    if (method !== 'POST')
      return refuse(response, { status: 405, text: 'Agents answer a POST' });
    return answerForwarded(forwarded, request, response, url);
  }
  const route = options.route(asked.plugin);
  if (route === null)
    return refuse(response, {
      status: 404,
      text: `This Computer runs no ${asked.plugin}`,
    });
  if (asked.door === 'ui') {
    if (!READS.has(method))
      return refuse(response, { status: 405, text: 'UI files are only read' });
    if (asked.rest === PAGE && existsSync(join(route.folder, UI_FILE)))
      return servePage(request, response);
    const file = uiFileOf(route.folder, asked.rest);
    return file === null
      ? refuse(response, NOT_FOUND)
      : serveFile(request, response, file);
  }
  if (route.process === null) return refuse(response, STARTING);
  pass(request, response, asked, route.process);
};

export const listen = (
  options: ServerOptions,
  forwarded: Forwarded = unanswered,
) =>
  Effect.acquireRelease(
    Effect.callback<
      { readonly port: number; readonly close: () => void },
      PortFailed
    >((resume) => {
      const listener = createServer((request, response) => {
        answer(options, forwarded, request, response).catch(() => {
          if (response.headersSent) response.destroy();
          else refuse(response, { status: 500, text: 'Not answered' });
        });
      });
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
              listener.closeAllConnections();
              listener.close();
            },
          }),
        );
      });
    }),
    ({ close }) => Effect.sync(close),
  ).pipe(Effect.map(({ port }) => port));
