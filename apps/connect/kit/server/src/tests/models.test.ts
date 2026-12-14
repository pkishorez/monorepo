import { createServer } from 'node:http';
import { Context, Duration, Effect, Layer, Schema, type Scope } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { Rpc, RpcGroup, RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import { describe, expect, it } from 'vitest';
import type { ModelChoice } from '@kestack/connect-plugin-contract/shared';
import {
  HOST_PATH,
  HostApi,
  TOKEN_HEADER,
  UnknownToken,
} from '@kestack/connect-plugin-contract/server';
import { Action, Plugin as Define } from '@kestack/connect-plugin-contract';
import { Plugin } from '../index.ts';
import { hostClient } from '../node/serve.ts';

const TOKEN = 'plugin-token';

const LIST: ReadonlyArray<ModelChoice> = [
  { provider: 'codex', model: 'gpt-5.5', effort: 'high' },
  { provider: 'claude', model: 'claude-opus-5-5' },
];

const OldHostApi = RpcGroup.make(
  Rpc.make('SetStatus', {
    payload: { status: Schema.Unknown },
    success: Schema.Void,
    error: UnknownToken,
  }),
  Rpc.make('Credential', { success: Schema.String, error: UnknownToken }),
);

const listening = (routes: Layer.Layer<never, never, any>) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      HttpRouter.serve(routes, {
        disableLogger: true,
        disableListenLog: true,
      }).pipe(
        Layer.provideMerge(
          NodeHttpServer.layer(createServer, {
            port: 0,
            host: '127.0.0.1',
            gracefulShutdownTimeout: Duration.seconds(1),
          }),
        ),
      ),
    );
    const address = Context.get(context, HttpServer.HttpServer).address;
    return `http://127.0.0.1:${'port' in address ? address.port : 0}`;
  });

const newCli = RpcServer.layerHttp({
  group: HostApi,
  path: HOST_PATH,
  protocol: 'http',
}).pipe(
  Layer.provide(RpcSerialization.layerNdjson),
  Layer.provide(
    HostApi.toLayer({
      SetStatus: () => Effect.void,
      Credential: () => Effect.succeed(''),
      Models: (_, { headers }) =>
        headers[TOKEN_HEADER] === TOKEN
          ? Effect.succeed(LIST)
          : Effect.fail(new UnknownToken()),
    }),
  ),
);

const oldCli = RpcServer.layerHttp({
  group: OldHostApi,
  path: HOST_PATH,
  protocol: 'http',
}).pipe(
  Layer.provide(RpcSerialization.layerNdjson),
  Layer.provide(
    OldHostApi.toLayer({
      SetStatus: () => Effect.void,
      Credential: () => Effect.succeed(''),
    }),
  ),
);

const modelsAt = (connectUrl: string, token = TOKEN) =>
  Effect.flatMap(
    hostClient({
      listen: '127.0.0.1:0',
      data: '/tmp',
      computer: 'mac',
      connectUrl,
      token,
      cloud: null,
    }),
    (client) => client.models.list,
  );

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('Plugin.models', () => {
  it('reads the Computer’s Models list from its CLI, in order', () =>
    live(
      Effect.gen(function* () {
        const url = yield* listening(newCli as never);
        expect(yield* modelsAt(url)).toEqual(LIST);
      }),
    ));

  it('is empty when the CLI refuses the token or is too old to say', () =>
    live(
      Effect.gen(function* () {
        expect(
          yield* modelsAt(yield* listening(newCli as never), 'wrong'),
        ).toEqual([]);
        expect(yield* modelsAt(yield* listening(oldCli as never))).toEqual([]);
      }),
    ));

  it('gives a Plugin’s handlers the list Plugin.test was given', () => {
    const pick = Action.query('pick', {
      about: 'The first model of a provider this Plugin runs.',
      output: Schema.String,
    });
    const Picker = Define.define({
      name: 'picker',
      title: 'Picker',
      about: 'Picks a model.',
      minCli: '0.0.6',
      tables: [],
      actions: [pick],
    });
    const server = Plugin.server(Picker, {
      handlers: {
        pick: () =>
          Effect.map(
            Plugin.models,
            (models) =>
              models.find(({ provider }) => provider === 'claude')?.model ??
              'none',
          ),
      },
    });
    return live(
      Effect.gen(function* () {
        const given = yield* Plugin.test(Picker, server, { models: LIST });
        expect(yield* given.client.pick()).toBe('claude-opus-5-5');
        const bare = yield* Plugin.test(Picker, server);
        expect(yield* bare.client.pick()).toBe('none');
      }),
    );
  });
});
