import { execFile } from 'node:child_process';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, relative, sep } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Effect } from 'effect';
import { auth, verify } from '@kestack/auth-toolkit/server';
import { makeAuthWorker } from '@kestack/auth-toolkit/worker';
import { memory } from '@kestack/auth-toolkit/worker/memory';
import {
  signInForTests,
  type TestSignIn,
} from '@kestack/auth-toolkit/worker/testing';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { cloudTable, serveOver } from '@kestack/connect-cloud/server';
import { copyOfTodos, releaseListIn } from '../world.ts';
import { freePort } from './ports.ts';
import { fromSource } from './source.ts';

const ZONE = 'kestack.localhost';
const SHELL = '/_shell.html';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export interface Person {
  readonly email: string;
  readonly name: string;
}

export const DEV: Person = { email: 'dev@kestack.dev', name: 'Dev' };
export const GRACE: Person = { email: 'grace@kestack.dev', name: 'Grace' };

type Answer = (request: Request) => Promise<Response>;

const listen = (port: number, answer: Answer) =>
  new Promise<Server>((resolve) => {
    const server = createServer(async (incoming, outgoing) => {
      const gone = new AbortController();
      outgoing.on('close', () => gone.abort());
      const method = incoming.method ?? 'GET';
      const answered = await answer(
        new Request(`http://${incoming.headers.host}${incoming.url}`, {
          method,
          headers: Object.entries(incoming.headers).flatMap(([name, value]) =>
            value === undefined
              ? []
              : [[name, Array.isArray(value) ? value.join(', ') : value]],
          ),
          signal: gone.signal,
          ...(method === 'GET' || method === 'HEAD'
            ? {}
            : {
                body: Readable.toWeb(incoming) as ReadableStream,
                duplex: 'half',
              }),
        }),
      ).catch((cause: unknown) => new Response(String(cause), { status: 500 }));
      const headers: Record<string, Array<string>> = {};
      for (const [name, value] of answered.headers)
        (headers[name] ??= []).push(value);
      outgoing.writeHead(answered.status, headers);
      if (answered.body === null) return void outgoing.end();
      Readable.fromWeb(answered.body as never)
        .on('error', () => outgoing.destroy())
        .pipe(outgoing);
    });
    server.listen(port, '::', () => resolve(server));
  });

interface Served {
  readonly type: string;
  readonly bytes: Buffer;
}

const filesIn = (folder: string): ReadonlyMap<string, Served> =>
  new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const path = join(entry.parentPath, entry.name);
        return [
          `/${relative(folder, path).split(sep).join('/')}`,
          {
            type: TYPES[extname(path)] ?? 'application/octet-stream',
            bytes: readFileSync(path),
          },
        ] as const;
      }),
  );

const BUILD = fileURLToPath(new URL('build.ts', import.meta.url));
const KE_CONNECT = fileURLToPath(
  new URL('../../../cli/bin/ke-connect.mjs', import.meta.url),
);
const RELEASES = 'releases/';
const run = promisify(execFile);

const releaseTodos = async (home: string) => {
  const plugins = join(home, 'plugins');
  copyOfTodos(plugins);
  const out = join(home, 'releases');
  await run(
    ...fromSource(KE_CONNECT, [
      'releases',
      plugins,
      '--out',
      out,
      '--base-url',
      `/${RELEASES.slice(0, -1)}`,
    ]),
  );
  return { list: releaseListIn(out), files: filesIn(out) };
};

const buildPages = async (authUrl: string, home: string) => {
  const [hub, authPages] = [join(home, 'hub'), join(home, 'auth-pages')];
  await run(
    ...fromSource(BUILD, [hub, authPages], {
      NODE_ENV: 'production',
      VITE_AUTH_URL: authUrl,
    }),
  );
  return { hub: filesIn(hub), authPages: filesIn(authPages) };
};

const throughLocalTunnel = (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname !== '127.0.0.1') return fetch(request);
  url.protocol = 'http:';
  return fetch(new Request(url, request));
};

const isPage = (request: Request) =>
  request.method === 'GET' &&
  !/\.[^/]+$/.test(new URL(request.url).pathname) &&
  (request.headers.get('accept') ?? '').includes('text/html');

export const startStack = async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'connect-real-')));
  const [authPort, connectPort] = [await freePort(), await freePort()];
  const authUrl = `http://auth.${ZONE}:${authPort}`;
  const connectUrl = `http://connect.${ZONE}:${connectPort}`;

  const [{ hub: hubFiles, authPages }, releases] = await Promise.all([
    buildPages(authUrl, home),
    releaseTodos(home),
  ]);

  const authWorker = makeAuthWorker(
    {
      url: authUrl,
      secret: 'connect-real-tests-secret-not-a-secret',
      google: { clientId: 'never-used', clientSecret: 'never-used' },
      database: memory(),
      cookieDomain: `.${ZONE}`,
      brand: { name: 'Connect' },
    },
    {
      assets: Object.fromEntries(
        [...authPages].map(([path, file]) => [
          path,
          { type: file.type, base64: file.bytes.toString('base64') },
        ]),
      ),
    },
  );
  const authorizing = { url: authUrl };
  const driver = makeNodeSQLite({ path: ':memory:' });
  await Effect.runPromise(
    SQLite.bind(cloudTable, { database: driver, mode: 'persistent' }).setup,
  );
  const cloud = serveOver({
    guard: auth.rpc(authorizing),
    whoIs: (request) => verify(request, authorizing),
    authInfo: authorizing,
    driver,
    linkKey: 'connect-real-tests-link-key',
    releases: releases.list,
    fetch: throughLocalTunnel,
    hub: {
      files: [],
      file: async (path) => {
        const file = path.startsWith(RELEASES)
          ? releases.files.get(`/${path.slice(RELEASES.length)}`)
          : undefined;
        return file === undefined
          ? null
          : new Response(new Uint8Array(file.bytes));
      },
    },
  });
  const hub = async (request: Request) => {
    const path = new URL(request.url).pathname;
    const file =
      hubFiles.get(path === '/' ? '/index.html' : path) ??
      (path === SHELL || isPage(request) ? hubFiles.get(SHELL) : undefined);
    return file === undefined
      ? new Response('Not found', { status: 404 })
      : new Response(new Uint8Array(file.bytes), {
          headers: { 'content-type': file.type },
        });
  };

  const servers = await Promise.all([
    listen(authPort, authWorker.handler),
    listen(connectPort, (request) => cloud(request, hub)),
  ]);

  return {
    home,
    authUrl,
    connectUrl,
    signIn: (person: Person): Promise<TestSignIn> =>
      signInForTests(authWorker, person),
    close: async ({ keep }: { readonly keep: boolean }) => {
      for (const server of servers) {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
      }
      if (!keep) rmSync(home, { recursive: true, force: true });
    },
  };
};

export type Stack = Awaited<ReturnType<typeof startStack>>;
