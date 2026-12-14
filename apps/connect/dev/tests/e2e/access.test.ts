import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CloudClient } from '@kestack/connect-hub/client';
import {
  FORWARD_HEADER,
  HEALTH,
  pluginComputerPath,
} from '@kestack/connect-cloud-contract/forward';
import { HUB_PATH } from '@kestack/connect-cloud-contract/hub';
import {
  CONNECT,
  copyOfTodos,
  credentialOf,
  DEV,
  GRACE,
  makeWorld,
  mcp,
  type Person,
  ready,
  type World,
} from '../world.ts';

let world: World;
let computer: Awaited<ReturnType<World['computer']>>;
let id: string;

const OTHER_SITE = 'https://elsewhere.test';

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
    { timeout: 120_000 },
  );
}, 180_000);

afterAll(() => world.close());

const rpcBody = JSON.stringify({
  _tag: 'Request',
  id: '1',
  tag: 'list_todos',
  payload: {},
  headers: [],
});

const callTodos = (
  options: {
    readonly as?: Person | null;
    readonly origin?: string;
    readonly plugin?: string;
  } = {},
) => {
  const as = options.as === undefined ? DEV : options.as;
  return world.answer(
    new Request(
      `${CONNECT}${pluginComputerPath(options.plugin ?? 'todos', id, '/rpc')}`,
      {
        method: 'POST',
        headers: {
          origin: options.origin ?? CONNECT,
          'content-type': 'application/ndjson',
          ...(as === null ? {} : { cookie: as.cookie }),
        },
        body: rpcBody,
      },
    ),
  );
};

const hubList = (headers: Record<string, string>) =>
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

const toolsList = (bearer: string | null) =>
  mcp(world, bearer, { method: 'tools/list' });

describe('who may call what, through HTTP', () => {
  it('lets the Hub call its own Computer, and refuses a browser signed out', async () => {
    expect((await callTodos()).status).toBe(200);
    expect((await callTodos({ as: null })).status).toBe(401);
    expect((await hubList({ origin: CONNECT }))._tag).toBe('Failure');
    expect((await hubList({ origin: CONNECT, cookie: DEV.cookie }))._tag).toBe(
      'Success',
    );
  });

  it('refuses a page on another site calling a Computer or the Hub API', async () => {
    const refused = await callTodos({ origin: OTHER_SITE });
    expect(refused.status).toBe(403);
    const hubApi = await world.answer(
      new Request(`${CONNECT}${HUB_PATH}`, {
        method: 'POST',
        headers: {
          origin: OTHER_SITE,
          cookie: DEV.cookie,
          'content-type': 'application/json',
        },
        body: '[]',
      }),
    );
    expect(hubApi.status).toBe(403);
  });

  it('refuses another account reaching this Computer', async () => {
    const refused = await callTodos({ as: GRACE });
    expect(refused.ok).toBe(false);
    expect([403, 404]).toContain(refused.status);
    expect(await world.hubApi(GRACE, (hub) => hub.List())).toEqual([]);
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

  it('refuses MCP without a Credential, and lets a Plugin’s Credential reach only that Plugin', async () => {
    expect((await toolsList(null)).status).toBe(401);
    expect((await toolsList('kc_mcp_old')).status).toBe(401);
    const todos = await credentialOf(world, 'todos');
    const listed = await toolsList(todos);
    expect(listed.status).toBe(200);
    const { result } = (await listed.json()) as {
      result: { tools: ReadonlyArray<{ name: string }> };
    };
    const apps = result.tools.map(({ name }) => name.split('__')[0]);
    expect(new Set(apps)).toEqual(new Set(['todos', 'computers']));
  });
});
