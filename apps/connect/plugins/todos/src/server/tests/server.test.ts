import { mkdtempSync, rmSync } from 'node:fs';
import { connect, createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Fiber, Layer, type Scope, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterEach, describe, expect, it } from 'vitest';
import { listen } from '@kestack/connect/plugin/node';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import { client as socketClient } from '@kestack/rpc-toolkit/rpc/websocket';
import { TodosApi } from '../rpc/todos/contract/index.js';
import { TodosServer } from '../index.js';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const toSocket = (socket: string) =>
  Effect.acquireRelease(
    Effect.callback<{ readonly server: Server; readonly port: number }>(
      (resume) => {
        const server = createServer((client) => {
          const upstream = connect({ path: socket });
          client.pipe(upstream).pipe(client);
          client.on('error', () => upstream.destroy());
          upstream.on('error', () => client.destroy());
        });
        server.listen(0, '127.0.0.1', () => {
          const address = server.address();
          resume(
            Effect.succeed({
              server,
              port: typeof address === 'object' && address ? address.port : 0,
            }),
          );
        });
      },
    ),
    ({ server }) => Effect.sync(() => server.close()),
  );

const serving = Effect.gen(function* () {
  const root = mkdtempSync(join(tmpdir(), 'todos-'));
  folders.push(root);
  const told: Array<object> = [];
  const socket = join(root, 'todos.sock');
  yield* listen(
    TodosServer,
    socket,
    {
      data: join(root, 'data'),
      state: join(root, 'state'),
      cache: join(root, 'cache'),
    },
    (message) => Effect.sync(() => void told.push(message)),
  );
  const { port } = yield* toSocket(socket);
  return { told, at: `http://127.0.0.1:${port}` };
});

const overHttp = (at: string) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      httpClient(TodosApi, { url: `${at}/rpc` }),
    );
    return yield* RpcClient.make(TodosApi).pipe(Effect.provideContext(context));
  });

const overSocket = (at: string) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      socketClient(TodosApi, {
        url: `${at.replace('http', 'ws')}/rpc`,
        retryTransientErrors: false,
      }),
    );
    return yield* RpcClient.make(TodosApi).pipe(Effect.provideContext(context));
  });

const mcpOf = async (at: string) => {
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': '2025-06-18',
  };
  const opened = await fetch(`${at}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 0,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '0.0.0' },
      },
    }),
  });
  expect(opened.status).toBe(200);
  const session = {
    ...headers,
    'mcp-session-id': opened.headers.get('mcp-session-id') ?? '',
  };
  await fetch(`${at}/mcp`, {
    method: 'POST',
    headers: session,
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    }),
  });
  let id = 1;
  return async (method: string, params: object) => {
    const answered = await fetch(`${at}/mcp`, {
      method: 'POST',
      headers: session,
      body: JSON.stringify({ jsonrpc: '2.0', id: id++, method, params }),
    });
    const text = await answered.text();
    const json = text.startsWith('{')
      ? text
      : text
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5))
          .at(-1)!;
    return JSON.parse(json).result;
  };
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the todos Plugin Server on its socket', () => {
  it('says the step it is on while it opens its database', () =>
    live(
      Effect.gen(function* () {
        const { told } = yield* serving;
        expect(told).toEqual([{ step: 'opening database' }]);
      }),
    ));

  it('answers its Plugin API over HTTP', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving;
        const todos = yield* overHttp(at);
        const milk = yield* todos.Add({ title: 'Buy milk' });
        expect(milk.title).toBe('Buy milk');
        expect((yield* todos.SetDone({ id: milk.id, done: true })).done).toBe(
          true,
        );
        const missing = yield* Effect.flip(todos.Remove({ id: 'nope' }));
        expect(missing._tag).toBe('TodoNotFound');
      }),
    ));

  it('streams the list over a WebSocket, an add through MCP included', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving;
        const todos = yield* overSocket(at);
        const seen = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(todos.Watch(), 2)),
        );
        yield* Effect.sleep('100 millis');
        const call = yield* Effect.promise(() => mcpOf(at));
        const added = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'add_todo',
            arguments: { title: '  Call Ada ' },
          }),
        );
        expect(added.isError ?? false).toBe(false);
        const lists = Array.from(yield* Fiber.join(seen));
        expect(lists.map((list) => list.map(({ title }) => title))).toEqual([
          [],
          ['Call Ada'],
        ]);
      }),
    ));

  it('offers its five tools over MCP, and they act on the same list', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving;
        const call = yield* Effect.promise(() => mcpOf(at));
        const tools = yield* Effect.promise(() => call('tools/list', {}));
        expect(
          tools.tools.map(({ name }: { name: string }) => name).sort(),
        ).toEqual([
          'add_todo',
          'complete_todo',
          'list_todos',
          'remove_todo',
          'reopen_todo',
        ]);
        const todos = yield* overHttp(at);
        const milk = yield* todos.Add({ title: 'Buy milk' });
        yield* Effect.promise(() =>
          call('tools/call', {
            name: 'complete_todo',
            arguments: { id: milk.id },
          }),
        );
        const listed = yield* Effect.promise(() =>
          call('tools/call', { name: 'list_todos', arguments: {} }),
        );
        expect(listed.structuredContent.todos).toEqual([
          { ...milk, done: true },
        ]);
      }),
    ));
});
