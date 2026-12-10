import { Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { CloudClient } from '@kestack/connect-cloud/client';
import { FORWARD_HEADER, HEALTH } from '@kestack/connect-protocol/forward';
import {
  HEARTBEAT_PATH,
  HeartbeatApi,
  VERSION_HEADER,
} from '@kestack/connect-protocol/heartbeat';
import { HUB_PATH } from '@kestack/connect-protocol/hub';
import {
  CONNECT,
  door,
  makeWorld,
  mcp,
  pluginOrigin,
  ready,
  signInToken,
  TODOS_FOLDER,
  type World,
} from '../world.ts';

let world: World;
let computer: Awaited<ReturnType<World['computer']>>;
let id: string;

const TODOS = pluginOrigin('todos');
const NOTES = pluginOrigin('notes');

beforeAll(async () => {
  world = await makeWorld('access');
  computer = await world.computer('access');
  await world.hub((hub) => hub.AddPlugin({ source: TODOS_FOLDER }));
  await world.hub((hub) =>
    hub.AddPlugin({ source: 'github.com/ada/plugins#notes' }),
  );
  ({ id } = await world.connection(ready('todos'), 120_000));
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

const credentialOf = (plugin: string) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const protocol = yield* Layer.build(
        client(HeartbeatApi, {
          url: `${CONNECT}${HEARTBEAT_PATH}`,
          headers: { [VERSION_HEADER]: '0.0.6' },
        }),
      );
      const heartbeat = yield* Effect.provideContext(
        versionedClient(HeartbeatApi),
        protocol,
      );
      const answer = yield* heartbeat.Report({
        id: 'stranger',
        name: 'stranger',
        key: 'stranger-key',
        version: '0.0.6',
        kind: 'linux',
        url: 'https://stranger.trycloudflare.com',
        plugins: {
          todos: {
            version: 'local-000000000000',
            title: 'Todos',
            status: { _tag: 'Ready' },
            update: null,
          },
        },
      });
      return answer.plugins.find((each) => each.plugin === plugin)!.credential;
    }).pipe(
      Effect.scoped,
      Effect.provideService(FetchHttpClient.Fetch, ((
        input: RequestInfo | URL,
        init?: RequestInit,
      ) => {
        const request = new Request(input, init);
        request.headers.set('authorization', `Bearer ${signInToken}`);
        return world.answer(request);
      }) as typeof globalThis.fetch),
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

  it('refuses MCP without a token and with a revoked one', async () => {
    expect((await toolsList(`${TODOS}/mcp`, null)).status).toBe(401);
    expect((await toolsList(`${CONNECT}/mcp`, null)).status).toBe(401);
    const created = await world.hub((hub) =>
      hub.CreateToken({ name: 'Claude' }),
    );
    expect((await toolsList(`${TODOS}/mcp`, created.token)).status).toBe(200);
    await world.hub((hub) => hub.RevokeToken({ id: created.id }));
    expect((await toolsList(`${TODOS}/mcp`, created.token)).status).toBe(401);
    expect((await toolsList(`${CONNECT}/mcp`, created.token)).status).toBe(401);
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
    const todos = await credentialOf('todos');
    expect((await toolsList(`${TODOS}/mcp`, todos)).status).toBe(200);
    const other = await toolsList(`${NOTES}/mcp`, todos);
    expect(other.status).toBe(403);
    expect(await other.json()).toMatchObject({ error: 'NotAllowed' });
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
