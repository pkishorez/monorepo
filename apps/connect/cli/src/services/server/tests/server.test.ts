import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import type { Scope } from 'effect';
import { Effect, Stream } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FORWARD_HEADER,
  signForward,
} from '@kestack/connect-cloud-contract/forward';
import {
  EVERY_PLUGIN,
  liveLine,
  type LivePlugins,
} from '@kestack/connect-cloud-contract/live';
import { TOKEN_HEADER } from '@kestack/connect-plugin-contract/server';
import { cleanUp, folder } from '../../../tests/fixtures/folders.js';
import { type Route, Server } from '../contract/index.js';
import { layer as serverLayer } from '../real/index.js';

afterEach(cleanUp);

const COMPUTER = 'computer-1';

const KEY = 'current-key';

const PREVIOUS = 'previous-key';

const PROCESS_TOKEN = 'process-token';

const UI = 'export const ui = "notes";\n';

const packageFolder = () => {
  const at = folder();
  mkdirSync(join(at, 'assets', 'photos'), { recursive: true });
  writeFileSync(join(at, 'ui.mjs'), UI);
  writeFileSync(join(at, 'ui.css'), 'body { color: red; }\n');
  writeFileSync(join(at, 'icon.svg'), '<svg/>');
  writeFileSync(join(at, 'assets', 'photos', 'cat.txt'), 'a cat');
  return at;
};

interface Heard {
  readonly method: string;
  readonly url: string;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
}

const pluginProcess = Effect.acquireRelease(
  Effect.callback<{
    readonly port: number;
    readonly heard: Array<Heard>;
    readonly close: () => void;
  }>((resume) => {
    const heard: Array<Heard> = [];
    const server = createServer((request, response) => {
      const chunks: Array<Buffer> = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        heard.push({
          method: request.method ?? '',
          url: request.url ?? '',
          headers: request.headers,
          body,
        });
        response.writeHead(200, { 'content-type': 'text/plain' });
        response.end(`answered ${body}`);
      });
    });
    server.listen(0, '127.0.0.1', () =>
      resume(
        Effect.succeed({
          port: (server.address() as AddressInfo).port,
          heard,
          close: () => {
            server.closeAllConnections();
            server.close();
          },
        }),
      ),
    );
  }),
  ({ close }) => Effect.sync(close),
);

const restarted: Array<string> = [];

let reports = 0;

const READY: LivePlugins = {
  notes: {
    version: '1.0.0',
    title: 'Notes',
    status: { _tag: 'Ready' },
    update: null,
  },
};

let followed = 0;

const lived = (plugin: string) =>
  Stream.concat(
    Stream.make<ReadonlyArray<LivePlugins>>(
      plugin === EVERY_PLUGIN ? READY : {},
      READY,
    ),
    Stream.never,
  ).pipe(
    Stream.onStart(Effect.sync(() => void (followed += 1))),
    Stream.ensuring(Effect.sync(() => void (followed -= 1))),
  );

const listening = (
  routes: Readonly<Record<string, Route>>,
  keys: ReadonlyArray<string> = [KEY],
) =>
  Effect.flatMap(Server, (server) =>
    server.listen({
      port: 0,
      keys: () => keys,
      computer: () => COMPUTER,
      route: (plugin) => routes[plugin] ?? null,
      restart: (plugin) => Effect.sync(() => void restarted.push(plugin)),
      live: lived,
      report: Effect.sync(() => void (reports += 1)),
    }),
  );

const live = <A, E>(effect: Effect.Effect<A, E, Server | Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect.pipe(Effect.provide(serverLayer))));

const signed = (
  path: string,
  options: {
    readonly key?: string;
    readonly at?: number;
    readonly method?: string;
    readonly plugin?: string;
  } = {},
) =>
  Effect.promise(() =>
    signForward(
      options.key ?? KEY,
      {
        method: options.method ?? 'GET',
        plugin: options.plugin ?? path.split('/')[2] ?? '',
        computer: COMPUTER,
        path,
      },
      options.at ?? Date.now(),
    ),
  );

const call = (
  port: number,
  path: string,
  init: {
    readonly signature?: string;
    readonly method?: string;
    readonly body?: string;
    readonly headers?: Readonly<Record<string, string>>;
  } = {},
) =>
  Effect.promise(async () => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        ...init.headers,
        ...(init.signature === undefined
          ? {}
          : { [FORWARD_HEADER]: init.signature }),
      },
      ...(init.body === undefined ? {} : { body: init.body }),
    });
    return {
      status: response.status,
      headers: response.headers,
      text: await response.text(),
    };
  });

const signedCall = (
  port: number,
  path: string,
  init: {
    readonly method?: string;
    readonly body?: string;
    readonly headers?: Readonly<Record<string, string>>;
  } = {},
) =>
  Effect.flatMap(
    signed(path, init.method === undefined ? {} : { method: init.method }),
    (signature) => call(port, path, { ...init, signature }),
  );

describe('the guard of the local server', () => {
  it('answers /health with no signature, and nothing else', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({});
        expect(yield* call(port, '/health')).toMatchObject({
          status: 200,
          text: '{"ok":true}',
        });
        expect((yield* call(port, '/')).status).toBe(401);
      }),
    ));

  it('refuses a call with no signature', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        expect(yield* call(port, '/plugins/notes/ui/ui.mjs')).toMatchObject({
          status: 401,
        });
      }),
    ));

  it('refuses a signature older than a minute', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        const path = '/plugins/notes/ui/ui.mjs';
        const signature = yield* signed(path, { at: Date.now() - 61_000 });
        expect((yield* call(port, path, { signature })).status).toBe(401);
      }),
    ));

  it('refuses a signature made with a key this Computer does not hold', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        const path = '/plugins/notes/ui/ui.mjs';
        const signature = yield* signed(path, { key: 'some-other-key' });
        expect((yield* call(port, path, { signature })).status).toBe(401);
      }),
    ));

  it('refuses a signature made for another path, method or plugin', () =>
    live(
      Effect.gen(function* () {
        const folderOf = packageFolder();
        const port = yield* listening({
          notes: { folder: folderOf, process: null },
          todos: { folder: folderOf, process: null },
        });
        const path = '/plugins/notes/ui/ui.mjs';
        const other = yield* signed('/plugins/notes/ui/ui.css');
        expect((yield* call(port, path, { signature: other })).status).toBe(
          401,
        );
        const posted = yield* signed(path, { method: 'POST' });
        expect((yield* call(port, path, { signature: posted })).status).toBe(
          401,
        );
        const todos = yield* signed(path, { plugin: 'todos' });
        expect((yield* call(port, path, { signature: todos })).status).toBe(
          401,
        );
      }),
    ));

  it('takes a signature made with the key before the current one', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening(
          { notes: { folder: packageFolder(), process: null } },
          [KEY, PREVIOUS],
        );
        const path = '/plugins/notes/ui/ui.mjs';
        const signature = yield* signed(path, { key: PREVIOUS });
        expect(yield* call(port, path, { signature })).toMatchObject({
          status: 200,
          text: UI,
        });
      }),
    ));

  it('says a Plugin this Computer does not run is not here', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({});
        expect((yield* signedCall(port, '/plugins/notes/rpc')).status).toBe(
          404,
        );
      }),
    ));
});

describe('a signed call to a Plugin', () => {
  it('reaches its process with its token, the query, and the body, and not the signature', () =>
    live(
      Effect.gen(function* () {
        const plugin = yield* pluginProcess;
        const port = yield* listening({
          notes: {
            folder: packageFolder(),
            process: { port: plugin.port, token: PROCESS_TOKEN },
          },
        });
        const answered = yield* signedCall(port, '/plugins/notes/rpc?x=1', {
          method: 'POST',
          body: 'hello',
          headers: { [TOKEN_HEADER]: 'forged', 'x-kept': 'yes' },
        });
        expect(answered).toMatchObject({
          status: 200,
          text: 'answered hello',
        });
        const [heard] = plugin.heard;
        expect(heard).toMatchObject({
          method: 'POST',
          url: '/rpc?x=1',
          body: 'hello',
        });
        expect(heard?.headers[TOKEN_HEADER]).toBe(PROCESS_TOKEN);
        expect(heard?.headers['x-kept']).toBe('yes');
        expect(heard?.headers[FORWARD_HEADER]).toBeUndefined();
      }),
    ));

  it('reaches its mcp and files doors too', () =>
    live(
      Effect.gen(function* () {
        const plugin = yield* pluginProcess;
        const port = yield* listening({
          notes: {
            folder: packageFolder(),
            process: { port: plugin.port, token: PROCESS_TOKEN },
          },
        });
        expect(
          (yield* signedCall(port, '/plugins/notes/mcp', { method: 'POST' }))
            .status,
        ).toBe(200);
        expect(
          (yield* signedCall(port, '/plugins/notes/files/a/b.png')).status,
        ).toBe(200);
        expect(plugin.heard.map(({ url }) => url)).toEqual([
          '/mcp',
          '/files/a/b.png',
        ]);
      }),
    ));

  it('restarts a Plugin when Cloud signs a POST to its restart door, even one with no Release yet', () =>
    live(
      Effect.gen(function* () {
        restarted.length = 0;
        const port = yield* listening({});
        const path = '/plugins/notes/restart';
        expect((yield* call(port, path, { method: 'POST' })).status).toBe(401);
        expect((yield* signedCall(port, path)).status).toBe(405);
        expect(restarted).toEqual([]);
        expect((yield* signedCall(port, path, { method: 'POST' })).status).toBe(
          202,
        );
        expect(restarted).toEqual(['notes']);
      }),
    ));

  it('keeps a live line open, every Plugin’s or one, until the reader goes', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({});
        for (const [path, first] of [
          ['/plugins/connect/live', READY],
          ['/plugins/notes/live', {}],
        ] as const) {
          expect((yield* call(port, path, { method: 'POST' })).status).toBe(
            401,
          );
          expect((yield* signedCall(port, path)).status).toBe(405);
          const signature = yield* signed(path, { method: 'POST' });
          const gone = new AbortController();
          const response = yield* Effect.promise(() =>
            fetch(`http://127.0.0.1:${port}${path}`, {
              method: 'POST',
              headers: { [FORWARD_HEADER]: signature },
              signal: gone.signal,
            }),
          );
          expect(response.status).toBe(200);
          expect(response.headers.get('content-type')).toBe(
            'application/x-ndjson',
          );
          const reader = response.body!.getReader();
          const { value } = yield* Effect.promise(() => reader.read());
          expect(new TextDecoder().decode(value)).toContain(liveLine(first));
          expect(followed).toBe(1);
          gone.abort();
          yield* Effect.promise(() =>
            vi.waitFor(() => expect(followed).toBe(0)),
          );
        }
      }),
    ));

  it('reports when Cloud signs a POST asking for it, and for no Plugin', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({});
        const before = reports;
        const path = '/plugins/connect/report';
        const post = { method: 'POST' };
        expect((yield* call(port, path, post)).status).toBe(401);
        expect((yield* signedCall(port, path)).status).toBe(405);
        expect(
          (yield* signedCall(port, '/plugins/notes/report', post)).status,
        ).toBe(404);
        expect(reports).toBe(before);
        expect((yield* signedCall(port, path, post)).status).toBe(202);
        expect(reports).toBe(before + 1);
      }),
    ));

  it('says the Plugin is starting while it has no process', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        expect((yield* signedCall(port, '/plugins/notes/rpc')).status).toBe(
          503,
        );
      }),
    ));

  it('refuses a door that is not there, and a path that climbs out', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        expect((yield* signedCall(port, '/plugins/notes/http/x')).status).toBe(
          401,
        );
        expect(
          (yield* signedCall(port, '/plugins/notes/ui/assets/%2e%2e/ui.mjs'))
            .status,
        ).toBe(401);
      }),
    ));
});

describe('the UI of a Plugin', () => {
  it('serves ui.mjs, ui.css, the icon and the assets from its package', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        const ui = yield* signedCall(port, '/plugins/notes/ui/ui.mjs');
        expect(ui).toMatchObject({ status: 200, text: UI });
        expect(ui.headers.get('content-type')).toContain('javascript');
        expect(
          (yield* signedCall(port, '/plugins/notes/ui/ui.css')).text,
        ).toContain('color: red');
        expect(
          yield* signedCall(port, '/plugins/notes/ui/assets/icon.svg'),
        ).toMatchObject({ status: 200, text: '<svg/>' });
        expect(
          yield* signedCall(port, '/plugins/notes/ui/assets/photos/cat.txt'),
        ).toMatchObject({ status: 200, text: 'a cat' });
        expect(
          (yield* signedCall(port, '/plugins/notes/ui/assets/missing.png'))
            .status,
        ).toBe(404);
        expect(
          (yield* signedCall(port, '/plugins/notes/ui/server.mjs')).status,
        ).toBe(404);
      }),
    ));

  it('answers a range with only those bytes', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        const path = '/plugins/notes/ui/assets/photos/cat.txt';
        const part = yield* signedCall(port, path, {
          headers: { range: 'bytes=2-4' },
        });
        expect(part).toMatchObject({ status: 206, text: 'cat' });
        expect(part.headers.get('content-range')).toBe('bytes 2-4/5');
        const tail = yield* signedCall(port, path, {
          headers: { range: 'bytes=-3' },
        });
        expect(tail).toMatchObject({ status: 206, text: 'cat' });
        expect(
          (yield* signedCall(port, path, { headers: { range: 'bytes=9-' } }))
            .status,
        ).toBe(416);
      }),
    ));

  it('is only read, and a malformed name is simply not found', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening({
          notes: { folder: packageFolder(), process: null },
        });
        expect(
          (yield* signedCall(port, '/plugins/notes/ui/ui.mjs', {
            method: 'POST',
          })).status,
        ).toBe(405);
        expect(
          (yield* signedCall(port, '/plugins/notes/ui/assets/%E0%A4%A')).status,
        ).toBe(404);
      }),
    ));
});
