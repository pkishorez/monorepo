import { Effect, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, type RpcClientError } from 'effect/rpc';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import {
  AgentsApi,
  type ChatEvent,
  ChatsApi,
  HUB_AGENTS_PATH,
  HUB_CHATS_PATH,
  TARGET_HEADER,
} from '@kestack/connect-protocol/agent';
import { Plugin, type Transport } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../../../plugins/todos/src/plugin.ts';
import {
  CONNECT,
  COOKIE,
  inUi,
  makeWorld,
  pluginOrigin,
  ready,
  type World,
} from '../world.ts';

let world: World;

beforeAll(async () => {
  world = await makeWorld('agents');
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await world.close();
});

type ChatsClient = RpcClient.FromGroup<
  typeof ChatsApi,
  RpcClientError.RpcClientError
>;

const inTodosUi = <A, E>(program: Effect.Effect<A, E, Transport>) =>
  inUi(world, 'todos')(program);

const fromHub =
  (computer: string) =>
  <A, E>(use: (api: ChatsClient) => Effect.Effect<A, E>) =>
    Effect.runPromise(
      Effect.flatMap(RpcClient.make(ChatsApi), use).pipe(
        Effect.scoped,
        Effect.provide(
          client(ChatsApi, {
            url: `${CONNECT}${HUB_CHATS_PATH}${computer}`,
            headers: { cookie: COOKIE, origin: CONNECT },
          }),
        ),
        Effect.provideService(FetchHttpClient.Fetch, ((
          input: RequestInfo | URL,
          init?: RequestInit,
        ) => world.answer(new Request(input, init))) as typeof fetch),
      ),
    );

const turnOnClaude = (computer: string) =>
  Effect.runPromise(
    Effect.flatMap(RpcClient.make(AgentsApi), (api) =>
      api.SetAgent({ provider: 'claude', on: true }),
    ).pipe(
      Effect.scoped,
      Effect.provide(
        client(AgentsApi, {
          url: `${CONNECT}${HUB_AGENTS_PATH}${computer}`,
          headers: { cookie: COOKIE, origin: CONNECT },
        }),
      ),
      Effect.provideService(FetchHttpClient.Fetch, ((
        input: RequestInfo | URL,
        init?: RequestInit,
      ) => world.answer(new Request(input, init))) as typeof fetch),
    ),
  );

const until =
  (ends: (event: ChatEvent) => boolean) =>
  <E>(events: Stream.Stream<ChatEvent, E>) =>
    events.pipe(
      Stream.takeUntil((event) => ends(event) || event._tag === 'Failed'),
      Stream.runCollect,
      Effect.map((all) => Array.from(all)),
    );

const turn = until((event) => event._tag === 'Ended');

const done = until(
  (event) => event._tag === 'Ended' && event.outcome === 'completed',
);

describe('an agent Chat, from the Hub through the Worker to the Computer', () => {
  it('holds a danger call for approval, and makes it once approved', async () => {
    const running = await world.computer('agents');
    const signedIn = await world.connection();
    await world.hub((hub) =>
      hub.Install({ id: signedIn.id, plugin: 'todos', runner: 'process' }),
    );
    const connection = await world.connection(ready('todos'), 120_000);

    vi.stubGlobal('location', { href: `${pluginOrigin('todos')}/` });
    const todos = Plugin.client(TodosPlugin).on(connection.id);
    const milk = await inTodosUi(todos.add_todo({ title: 'Buy milk' }));

    await turnOnClaude(connection.id);
    const hub = fromHub(connection.id);
    const started = await hub((api) =>
      turn(
        api.Start({
          plugin: 'todos',
          target: connection.id,
          model: { provider: 'claude', model: 'claude-small' },
          text: `call remove_todo ${JSON.stringify({ id: milk.id })}`,
          skill: null,
        }),
      ),
    );
    const chat = started.find((event) => event._tag === 'Started');
    const held = started.find((event) => event._tag === 'ApprovalHeld');
    expect(chat).toBeDefined();
    expect(held).toMatchObject({
      action: 'remove_todo',
      input: { id: milk.id },
      risk: 'danger',
    });
    expect(started.at(-1)).toMatchObject({
      _tag: 'Ended',
      outcome: 'waiting',
    });
    expect(await inTodosUi(todos.list_todos())).toEqual({ todos: [milk] });

    const id = chat?._tag === 'Started' ? chat.chat : '';
    const approval = held?._tag === 'ApprovalHeld' ? held.approval : '';
    await hub((api) =>
      api.Respond(
        { plugin: 'todos', chat: id, approval, approve: true },
        { headers: { [TARGET_HEADER]: connection.id } },
      ),
    );

    await vi.waitFor(
      async () =>
        expect(await inTodosUi(todos.list_todos())).toEqual({ todos: [] }),
      { timeout: 30_000, interval: 200 },
    );
    const opened = await hub((api) =>
      done(api.Open({ plugin: 'todos', chat: id })),
    );
    expect(opened).toContainEqual(
      expect.objectContaining({
        _tag: 'ApprovalAnswered',
        approval,
        approved: true,
      }),
    );

    await running.stop();
  }, 240_000);
});
