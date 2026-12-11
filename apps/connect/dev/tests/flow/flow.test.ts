import { Effect } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { HUB_LIVE_PATH, type LiveLine } from '@kestack/connect-protocol/live';
import { Plugin, Transports } from '@kestack/connect-plugin/ui';
import type { Transport } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../../../plugins/todos/src/plugin.ts';
import {
  CONNECT,
  COOKIE,
  credentialOf,
  door,
  makeWorld,
  mcp,
  pluginOrigin,
  ready,
  TODOS_FOLDER,
  type World,
} from '../world.ts';

let world: World;

beforeAll(async () => {
  world = await makeWorld('flow');
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await world.close();
});

const TODOS = pluginOrigin('todos');

const browserFetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  request.headers.set('cookie', COOKIE);
  request.headers.set('origin', TODOS);
  return world.answer(request);
}) as typeof globalThis.fetch;

const inTodosUi = <A, E>(program: Effect.Effect<A, E, Transport>) =>
  Effect.runPromise(
    program.pipe(
      Effect.provide(Transports.real),
      Effect.provideService(FetchHttpClient.Fetch, browserFetch),
    ),
  );

const toolsOf = async (url: string, bearer: string) =>
  (
    (await (
      await mcp(world, url, bearer, { method: 'tools/list' })
    ).json()) as {
      result: {
        tools: ReadonlyArray<{
          name: string;
          inputSchema: { properties?: Record<string, unknown> };
        }>;
      };
    }
  ).result.tools;

const call = async (
  url: string,
  bearer: string,
  name: string,
  args: Record<string, unknown>,
) =>
  (
    (await (
      await mcp(world, url, bearer, {
        method: 'tools/call',
        params: { name, arguments: args },
      })
    ).json()) as {
      result: { isError?: boolean; structuredContent?: unknown };
    }
  ).result;

describe('a Plugin, from a folder to the Browser and an MCP client', () => {
  it('runs on the Computer and answers through the Worker on every line', async () => {
    const running = await world.computer('flow');
    const signedIn = await world.connection();

    const added = await world.keConnect([
      'add',
      TODOS_FOLDER,
      '--name',
      'flow',
    ]);
    expect(added.output).toContain('Added todos from');
    expect(added.code).toBe(0);

    const connection = await world.connection(ready('todos'), 120_000);
    expect(connection.id).toBe(signedIn.id);
    expect(
      connection.plugins.find(({ plugin }) => plugin === 'todos')?.version,
    ).toMatch(/^local-[a-f0-9]{12}$/);

    const computers = await door(world, 'todos', '/computers');
    expect(await computers.json()).toEqual([
      expect.objectContaining({ id: connection.id, online: true }),
    ]);

    const live = await world.answer(
      new Request(`${CONNECT}${HUB_LIVE_PATH}${connection.id}`, {
        method: 'POST',
        headers: { cookie: COOKIE, origin: CONNECT },
      }),
    );
    expect(live.status).toBe(200);
    const lines = live.body!.getReader();
    const heard = async (done: (line: string) => boolean) => {
      const decoder = new TextDecoder();
      for (;;) {
        const { value } = await lines.read();
        const found = decoder.decode(value).split('\n').find(done);
        if (found !== undefined) return JSON.parse(found) as LiveLine;
      }
    };
    expect(await heard((line) => line !== '')).toMatchObject({
      plugins: { todos: { status: { _tag: 'Ready' } } },
    });
    await world.hub((hub) => hub.Stop({ id: connection.id, plugin: 'todos' }));
    await heard((line) => line.includes('Stopped'));
    await world.hub((hub) => hub.Start({ id: connection.id, plugin: 'todos' }));
    await heard((line) => line.includes('Ready'));
    await lines.cancel();
    await world.connection(ready('todos'));

    vi.stubGlobal('location', { href: `${TODOS}/` });
    const todos = Plugin.client(TodosPlugin).on(connection.id);
    const milk = await inTodosUi(todos.add_todo({ title: 'Buy milk' }));
    expect(milk).toMatchObject({ title: 'Buy milk', done: false });
    expect(await inTodosUi(todos.list_todos())).toEqual({ todos: [milk] });

    const credential = await credentialOf(world, 'todos');
    const tools = await toolsOf(`${CONNECT}/mcp`, credential);
    expect(tools.map(({ name }) => name)).toContain('computers');
    expect(
      tools.find(({ name }) => name === 'todos__add_todo')?.inputSchema,
    ).toMatchObject({ properties: { computer: expect.anything() } });
    const bread = await call(`${CONNECT}/mcp`, credential, 'todos__add_todo', {
      title: 'Buy bread',
      computer: connection.id,
    });
    expect(bread.isError ?? false).toBe(false);

    const listed = await call(
      `${CONNECT}/mcp`,
      credential,
      'todos__list_todos',
      {
        computer: connection.id,
      },
    );
    expect(listed.isError ?? false).toBe(false);
    expect(JSON.stringify(listed.structuredContent)).toContain('Buy bread');
    expect(JSON.stringify(listed.structuredContent)).toContain('Buy milk');

    const plugins = await world.keConnect(['plugins', '--name', 'flow']);
    expect(plugins.output).toContain('todos');
    expect(plugins.output).toContain('here: Ready');

    await running.stop();
  }, 240_000);
});
