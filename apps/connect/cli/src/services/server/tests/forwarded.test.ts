import {
  Effect,
  Layer,
  Redacted,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { AgentsApi, ChatsApi } from '@kestack/connect-cloud-contract/agent';
import {
  FORWARD_HEADER,
  signForward,
} from '@kestack/connect-cloud-contract/forward';
import { agents } from '../../agents/fake/index.js';
import { chats } from '../../chats/fake/index.js';
import { Live } from '../../live/contract/index.js';
import { make as makeLive } from '../../live/real/index.js';
import { secrets } from '../../secrets/fake/index.js';
import { store } from '../../store/fake/index.js';
import { Server } from '../contract/index.js';
import { forwarded } from '../../../server/index.js';
import { layerOver } from '../real/index.js';

const COMPUTER = 'computer-1';
const KEY = 'current-key';

const fakeLayer = <S, Out>(fake: {
  readonly initial: S;
  readonly layer: (
    state: SubscriptionRef.SubscriptionRef<S>,
  ) => Layer.Layer<Out>;
}) => Layer.unwrap(Effect.map(SubscriptionRef.make(fake.initial), fake.layer));

const noChats = Layer.effect(
  Live,
  Effect.tap(makeLive, (live) =>
    live.reach({
      cli: () => undefined,
      chats: () => ({
        model: { attention: {} },
        operations: {
          start: () => Effect.die('no Chats in this test'),
          wake: () => Effect.void,
        },
        child: () => undefined,
      }),
      changes: Stream.empty,
    }),
  ),
);

const answering = layerOver(forwarded).pipe(
  Layer.provide(
    Layer.mergeAll(
      fakeLayer(agents),
      fakeLayer(secrets),
      fakeLayer(chats),
      fakeLayer(store),
      noChats,
    ),
  ),
);

const listening = Effect.flatMap(Server, (server) =>
  server.listen({
    port: 0,
    keys: () => [KEY],
    computer: () => COMPUTER,
    route: () => null,
    restart: () => Effect.void,
    live: () => Stream.empty,
    report: Effect.void,
  }),
);

const protocolOf = (port: number, path: string) =>
  Effect.gen(function* () {
    const signature = yield* Effect.promise(() =>
      signForward(
        KEY,
        { method: 'POST', plugin: 'connect', computer: COMPUTER, path },
        Date.now(),
      ),
    );
    return yield* Layer.build(
      RpcClient.layerProtocolHttp({
        url: `http://127.0.0.1:${port}${path}`,
        transformClient: HttpClient.mapRequest((request) =>
          HttpClientRequest.setHeader(
            HttpClientRequest.setUrl(request, request.url.replace(/\/$/, '')),
            FORWARD_HEADER,
            signature,
          ),
        ),
      }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    );
  });

const live = <A, E>(effect: Effect.Effect<A, E, Server | Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect.pipe(Effect.provide(answering))));

describe('the forwarded agents and chats routes', () => {
  it('answers AgentsApi at /plugins/connect/agents', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening;
        const client = yield* RpcClient.make(AgentsApi).pipe(
          Effect.provideContext(
            yield* protocolOf(port, '/plugins/connect/agents'),
          ),
        );
        expect(yield* client.Models()).toEqual(agents.initial.models);
        const kept = yield* client.SetKey({
          name: 'openrouter',
          value: Redacted.make('sk-or-1234567890'),
        });
        expect(kept.last4).toBe('7890');
        expect((yield* client.Keys()).map((each) => each.name)).toEqual([
          'openrouter',
        ]);
      }),
    ));

  it('answers ChatsApi at /plugins/connect/chats', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening;
        const client = yield* RpcClient.make(ChatsApi).pipe(
          Effect.provideContext(
            yield* protocolOf(port, '/plugins/connect/chats'),
          ),
        );
        expect(yield* client.Chats({ plugin: 'todos' })).toEqual([]);
        const missing = yield* Effect.flip(
          client.Cancel({ plugin: 'todos', chat: 'nope' }),
        );
        expect(missing._tag).toBe('ChatNotFound');
      }),
    ));

  it('refuses an unsigned call and a Plugin other than connect', () =>
    live(
      Effect.gen(function* () {
        const port = yield* listening;
        const status = (path: string, headers: Record<string, string> = {}) =>
          Effect.promise(() =>
            fetch(`http://127.0.0.1:${port}${path}`, {
              method: 'POST',
              headers,
              body: '',
            }).then((response) => response.status),
          );
        expect(yield* status('/plugins/connect/agents')).toBe(401);
        const signature = yield* Effect.promise(() =>
          signForward(
            KEY,
            {
              method: 'POST',
              plugin: 'todos',
              computer: COMPUTER,
              path: '/plugins/todos/agents',
            },
            Date.now(),
          ),
        );
        expect(
          yield* status('/plugins/todos/agents', {
            [FORWARD_HEADER]: signature,
          }),
        ).toBe(404);
      }),
    ));
});
