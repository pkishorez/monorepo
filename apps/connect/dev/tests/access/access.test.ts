import { Effect } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CloudClient } from '@kestack/connect-cloud/client';
import { FORWARD_HEADER, HEALTH } from '@kestack/connect-protocol/forward';
import { HUB_PATH } from '@kestack/connect-protocol/hub';
import {
  CONNECT,
  copyOfTodos,
  credentialOf,
  door,
  makeWorld,
  mcp,
  pluginOrigin,
  ready,
  signInToken,
  type World,
} from '../world.ts';

let world: World;
let computer: Awaited<ReturnType<World['computer']>>;
let id: string;

const TODOS = pluginOrigin('todos');
const NOTES = pluginOrigin('local-notes');

beforeAll(async () => {
  world = await makeWorld('access');
  computer = await world.computer('access');
  ({ id } = await world.connection());
  await world.hub((hub) =>
    hub.Install({ id, plugin: 'todos', runner: 'process' }),
  );
  const notes = copyOfTodos(
    mkdtempSync(join(world.home, 'apps-')),
    'local-notes',
  );
  await world.hub((hub) => hub.AddPlugin({ source: notes, computer: id }));
  await world.connection(
    (connection) =>
      ready('todos')(connection) && ready('local-notes')(connection),
    120_000,
  );
}, 180_000);

afterAll(() => world.close());

const toolsList = (url: string, bearer: string | null) =>
  mcp(world, url, bearer, { method: 'tools/list' });

const anonymousHub = (headers: Record<string, string> = {}) =>
  Effect.runPromise(
    Effect.flatMap(CloudClient, (hub) => hub.List()).pipe(
      Effect.provide(CloudClient.layer(CONNECT)),
      Effect.provideService(FetchHttpClient.Fetch, ((
        input: RequestInfo | URL,
        init?: RequestInit,
      ) => {
        const request = new Request(input, init);
        for (const [name, value] of Object.entries(headers))
          request.headers.set(name, value);
        return world.answer(request);
      }) as typeof globalThis.fetch),
      Effect.result,
    ),
  );

const rpcBody = JSON.stringify({
  _tag: 'Request',
  id: '1',
  tag: 'list_todos',
  payload: {},
  headers: [],
});

describe('who may call what, through HTTP', () => {
  it('refuses You signed out, at the door and at the Hub API', async () => {
    const call = await door(world, 'todos', `/c/${id}/rpc`, {
      cookie: false,
      method: 'POST',
      body: rpcBody,
    });
    expect(call.status).toBe(401);
    expect(
      (await door(world, 'todos', '/computers', { cookie: false })).status,
    ).toBe(401);
    expect((await anonymousHub())._tag).toBe('Failure');
    expect((await door(world, 'todos', '/computers')).status).toBe(200);
  });

  it("refuses another Plugin's page calling this Plugin's Computers", async () => {
    const refused = await door(world, 'todos', `/c/${id}/rpc`, {
      origin: NOTES,
      method: 'POST',
      body: rpcBody,
    });
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ error: 'NotThisPlugin' });
  });

  it('refuses MCP without a Credential, and serves none at a Plugin door', async () => {
    expect((await toolsList(`${CONNECT}/mcp`, null)).status).toBe(401);
    expect((await toolsList(`${CONNECT}/mcp`, 'kc_mcp_old')).status).toBe(401);
    expect((await toolsList(`${TODOS}/mcp`, null)).status).toBe(405);
  });

  it('refuses a call to the Computer that Cloud did not sign', async () => {
    const local = `http://127.0.0.1:${computer.port}`;
    expect((await fetch(`${local}${HEALTH}`)).status).toBe(200);
    const unsigned = await fetch(`${local}/plugins/todos/rpc`, {
      method: 'POST',
      body: rpcBody,
    });
    expect(unsigned.status).toBe(401);
    const forged = await fetch(`${local}/plugins/todos/rpc`, {
      method: 'POST',
      headers: { [FORWARD_HEADER]: `${Date.now()}.${'0'.repeat(64)}` },
      body: rpcBody,
    });
    expect(forged.status).toBe(401);
  });

  it("lets a Plugin's Credential reach only that Plugin", async () => {
    const todos = await credentialOf(world, 'todos');
    const listed = await toolsList(`${CONNECT}/mcp`, todos);
    expect(listed.status).toBe(200);
    const { result } = (await listed.json()) as {
      result: { tools: ReadonlyArray<{ name: string }> };
    };
    const apps = result.tools.map(({ name }) => name.split('__')[0]);
    expect(new Set(apps)).toEqual(new Set(['todos', 'computers']));
  });

  it("refuses a Plugin's page calling the Hub API", async () => {
    const refused = await world.answer(
      new Request(`${CONNECT}${HUB_PATH}`, {
        method: 'POST',
        headers: {
          origin: TODOS,
          cookie: 'session=dev',
          'content-type': 'application/json',
        },
        body: '[]',
      }),
    );
    expect(refused.status).toBe(403);
    expect(
      (await anonymousHub({ authorization: `Bearer ${signInToken}` }))._tag,
    ).toBe('Success');
  });
});
