import { Effect, Layer, Redacted, Stream } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import {
  AgentsApi,
  ChatsApi,
  TARGET_HEADER,
} from '@kestack/connect-cloud-contract/agent';
import { type ChatEvent } from '@kestack/connect-plugin-contract/shared';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Place } from '../../place/contract/index.ts';
import { SignIns } from '../../sign-ins/contract/index.ts';
import { Agents } from '../contract/index.ts';
import { agentsLayer } from '../real/index.ts';

const CONNECT = 'https://connect.kishore.test';

const MODEL = { provider: 'claude', model: 'claude-sonnet-4-5' } as const;

const EVENTS: ReadonlyArray<ChatEvent> = [
  { _tag: 'Prompted', text: 'More', at: 1 },
  { _tag: 'Ended', outcome: 'completed', at: 2 },
];

const seen: Array<{ url: string; target: string | null; key?: string }> = [];

const agentsServer = server(
  AgentsApi,
  AgentsApi.toLayer({
    Providers: () => Effect.succeed([]),
    SetAgent: () => Effect.void,
    Models: () => Effect.succeed([MODEL]),
    SetModels: () => Effect.void,
    Keys: () => Effect.succeed([]),
    SetKey: ({ name, value }) =>
      Effect.sync(() => {
        seen.push({ url: 'SetKey', target: null, key: Redacted.value(value) });
        return { name, last4: '1234', checked: 'unchecked' as const, setAt: 1 };
      }),
    RemoveKey: () => Effect.void,
  }),
);

const chatsServer = server(
  ChatsApi,
  ChatsApi.toLayer({
    Chats: () => Effect.succeed([]),
    Start: () => Stream.fromIterable(EVENTS),
    Send: () => Stream.fromIterable(EVENTS),
    Open: () => Stream.fromIterable(EVENTS),
    Respond: () => Effect.void,
    Cancel: () => Effect.void,
    Notes: () => Effect.succeed({ skill: null, learnings: '' }),
    Attention: () => Stream.make([]),
  }),
);

afterEach(() => {
  vi.unstubAllGlobals();
  seen.length = 0;
});

const answering = (answer: (request: Request) => Promise<Response>) =>
  vi.stubGlobal(
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const line = JSON.parse(
        (await request.clone().text()).split('\n')[0]!,
      ) as {
        readonly headers: ReadonlyArray<readonly [string, string]>;
      };
      seen.push({
        url: request.url,
        target:
          line.headers.find(([name]) => name === TARGET_HEADER)?.[1] ?? null,
      });
      return answer(request);
    },
  );

const layer = agentsLayer.pipe(
  Layer.provide(
    Layer.mergeAll(
      Layer.succeed(Place, Place.of({ phone: null, connect: CONNECT })),
      Layer.succeed(
        SignIns,
        SignIns.of({ bearer: () => Effect.succeed(null) }),
      ),
    ),
  ),
);

const AT = { account: 'ada', computer: 'ada-macbook' };

it('reaches a Computer’s Agents and Chats through Cloud, naming the Target of a Chat it continues', async () => {
  answering((request) =>
    new URL(request.url).pathname.startsWith('/rpc/agents/')
      ? agentsServer(request)
      : chatsServer(request),
  );
  const result = await Effect.gen(function* () {
    const agents = yield* Agents;
    const models = yield* agents.models(AT);
    const key = yield* agents.setKey(
      AT,
      'openrouter',
      Redacted.make('sk-or-1234'),
    );
    const sent = yield* agents
      .send(AT, {
        plugin: 'todos',
        chat: 'c1',
        target: 'ada-mini',
        text: 'More',
        model: MODEL,
      })
      .pipe(Stream.runCollect);
    return { models, key, sent: [...sent] };
  }).pipe(Effect.provide(layer), Effect.runPromise);

  expect(result.models).toEqual([MODEL]);
  expect(result.key.last4).toBe('1234');
  expect(result.sent).toEqual(EVENTS);
  expect(seen).toEqual([
    { url: `${CONNECT}/rpc/agents/ada-macbook/`, target: null },
    { url: `${CONNECT}/rpc/agents/ada-macbook/`, target: null },
    { url: 'SetKey', target: null, key: 'sk-or-1234' },
    { url: `${CONNECT}/rpc/chats/ada-macbook/`, target: 'ada-mini' },
  ]);
});

it('says a Computer is too old when Cloud answers it cannot follow it', async () => {
  answering(async () =>
    Response.json(
      {
        error: 'ComputerTooOld',
        why: 'Update ke-connect on Ada-MacBook to use agents.',
      },
      { status: 409 },
    ),
  );
  const away = await Effect.gen(function* () {
    const agents = yield* Agents;
    return yield* Effect.flip(agents.providers(AT));
  }).pipe(Effect.provide(layer), Effect.runPromise);
  expect(away).toMatchObject({
    _tag: 'Away',
    tooOld: true,
    why: 'Update ke-connect on Ada-MacBook to use agents.',
  });
});

it('says why when the Computer is offline', async () => {
  answering(async () =>
    Response.json(
      { error: 'ComputerOffline', why: 'Ada-MacBook is offline.' },
      { status: 503 },
    ),
  );
  const away = await Effect.gen(function* () {
    const agents = yield* Agents;
    return yield* agents.attention(AT).pipe(Stream.runCollect, Effect.flip);
  }).pipe(Effect.provide(layer), Effect.runPromise);
  expect(away).toMatchObject({ tooOld: false, why: 'Ada-MacBook is offline.' });
});
