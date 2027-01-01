import { once } from 'node:events';
import { createServer, request } from 'node:http';
import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
import { Effect } from 'effect';
import { expect, it, vi } from 'vitest';
import { openGate } from '../real/actor-tunnel/effects/gate.js';

const KEY = 'the-key';
const HOST = 'one.trycloudflare.com';
const COOKIE = `theme=dark; devtools-tunnel=${KEY}`;

const withGate = (
  play: (
    ask: (
      path: string,
      headers?: Record<string, string>,
    ) => Promise<IncomingMessage>,
    seen: Array<IncomingMessage>,
    gate: { readonly local: string; readonly unusedFor: () => number },
  ) => Promise<void>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const seen: Array<IncomingMessage> = [];
        const devtools = createServer((asked, answer) => {
          seen.push(asked);
          answer.end('devtools');
        });
        devtools.on('upgrade', (asked, socket) => {
          seen.push(asked);
          socket.pipe(socket);
          socket.write(
            'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n',
          );
        });
        yield* Effect.acquireRelease(
          Effect.promise(
            () =>
              new Promise<void>((resolve) =>
                devtools.listen(0, '127.0.0.1', resolve),
              ),
          ),
          () => Effect.sync(() => devtools.close()),
        );
        const { port } = devtools.address() as AddressInfo;
        const { local, unusedFor } = yield* openGate({
          devtools: `http://127.0.0.1:${port}`,
          key: KEY,
        });
        const ask = (path: string, headers: Record<string, string> = {}) =>
          new Promise<IncomingMessage>((resolve, reject) => {
            const { hostname, port: gate } = new URL(local);
            const sent = request({
              hostname,
              port: gate,
              path,
              headers: { host: HOST, ...headers },
            });
            sent.on('response', (answer) => {
              answer.resume();
              resolve(answer);
            });
            sent.on('upgrade', (answer, socket) => {
              socket.destroy();
              resolve(answer);
            });
            sent.on('error', reject);
            sent.end();
          });
        yield* Effect.promise(() =>
          play(ask, seen, {
            local,
            unusedFor: () => Effect.runSync(unusedFor),
          }),
        );
      }),
    ),
  );

it('opens nothing without the key, and remembers a browser that had it', () =>
  withGate(async (ask, seen) => {
    for (const path of ['/', '/flows/', '/?key=wrong', '/rpc/workbench'])
      expect((await ask(path)).statusCode, path).toBe(403);
    expect(
      (await ask('/', { cookie: 'devtools-tunnel=wrong' })).statusCode,
    ).toBe(403);
    expect(seen).toEqual([]);
    const first = await ask(`/flows/?key=${KEY}&a=1`);
    expect(first.statusCode).toBe(302);
    expect(first.headers.location).toBe('/flows/?a=1');
    expect(first.headers['set-cookie']?.[0]).toMatch(
      /^devtools-tunnel=the-key;.*HttpOnly; Secure/,
    );
    expect((await ask('/flows/', { cookie: COOKIE })).statusCode).toBe(200);
  }));

it('leads only to DevTools itself when a link tries to lead elsewhere', () =>
  withGate(async (ask) => {
    const { headers } = await ask(`//elsewhere.example?key=${KEY}`);
    expect(headers.location).not.toMatch(/^\/\//);
    expect(headers.location).not.toContain('elsewhere');
  }));

it('never leads to MCP, however it is written', () =>
  withGate(async (ask, seen) => {
    for (const path of [
      '/mcp',
      '/mcp/',
      '/mcp?a=1',
      '//mcp',
      '/MCP',
      '/%6dcp',
      '/%2fmcp',
      '/./mcp',
      '/flows/..%2f..%2fmcp',
      '/flows/%2e%2e/mcp',
      'http://127.0.0.1/mcp',
    ])
      expect((await ask(path, { cookie: COOKIE })).statusCode, path).toBe(403);
    expect(seen).toEqual([]);
  }));

it('looks to DevTools like a page of its own, for a socket too, and never hands it the key', () =>
  withGate(async (ask, seen) => {
    const own = { cookie: COOKIE, origin: `https://${HOST}` };
    await ask('/rpc/workbench', own);
    const socket = await ask('/kabuki/sessions', {
      ...own,
      connection: 'Upgrade',
      upgrade: 'websocket',
    });
    expect(socket.statusCode).toBe(101);
    for (const { headers } of seen) {
      expect(headers.host).toMatch(/^127\.0\.0\.1:/);
      expect(headers.origin).toBe(`http://${headers.host}`);
      expect(headers.cookie).toBe('theme=dark');
    }
    expect(
      (await ask('/', { ...own, origin: 'https://evil.test' })).statusCode,
    ).toBe(403);
  }));

it('refuses an address it cannot read, and goes on', () =>
  withGate(async (ask) => {
    expect((await ask('//')).statusCode).toBe(400);
    expect((await ask('/', { cookie: COOKIE })).statusCode).toBe(200);
  }));

it('is unused while a page that was left open only keeps its line', () =>
  withGate(async (ask, _, { local, unusedFor }) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { hostname, port } = new URL(local);
      const line = await new Promise<Duplex>((resolve, reject) => {
        const sent = request({
          hostname,
          port,
          path: '/kabuki/sessions',
          headers: {
            host: HOST,
            cookie: COOKIE,
            connection: 'Upgrade',
            upgrade: 'websocket',
          },
        });
        sent.on('upgrade', (_answer, socket) => resolve(socket));
        sent.on('error', reject);
        sent.end();
      });
      vi.setSystemTime(Date.now() + 60_000);
      line.write('ping');
      await once(line, 'data');
      expect(unusedFor()).toBe(60_000);
      await ask('/', { cookie: COOKIE });
      expect(unusedFor()).toBe(0);
      line.destroy();
    } finally {
      vi.useRealTimers();
    }
  }));
