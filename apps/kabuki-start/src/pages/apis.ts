import { Clock, Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { HelloHttp, HelloRpc, LEVELS } from '../apis/index.ts';
import { about } from './shared/metadata/index.ts';

const Api = Schema.Literals(['http', 'rpc']);
const Level = Schema.Literals(LEVELS);

const Caller = Schema.TaggedUnion({
  Checking: {},
  SignedOut: {},
  SignedIn: { id: Schema.String, email: Schema.String },
});

const Answer = Schema.Struct({
  ok: Schema.Boolean,
  sent: Schema.Boolean,
  status: Schema.String,
  body: Schema.String,
  ms: Schema.Number,
});

const Call = Schema.TaggedUnion({
  Idle: {},
  Sending: {},
  Answered: { answer: Answer },
});

const Calls = Schema.Struct({
  public: Call,
  authenticated: Call,
  authorized: Call,
});

const idle = {
  public: { _tag: 'Idle' },
  authenticated: { _tag: 'Idle' },
  authorized: { _tag: 'Idle' },
} as const;

const HTTP_STATUS: Readonly<Record<string, number>> = {
  Unauthenticated: 401,
  Forbidden: 403,
  AccountChanged: 409,
  Unavailable: 503,
};

const settle = <E extends { readonly _tag: string; readonly message: string }>(
  api: 'http' | 'rpc',
  sent: boolean,
  hello: Effect.Effect<string, E>,
) =>
  Effect.gen(function* () {
    const start = yield* Clock.currentTimeMillis;
    const outcome = yield* Effect.result(hello);
    const ms = (yield* Clock.currentTimeMillis) - start;
    if (outcome._tag === 'Success')
      return {
        ok: true,
        sent: true,
        status: api === 'http' ? '200 OK' : 'Success',
        body: JSON.stringify(outcome.success),
        ms,
      };
    const error = outcome.failure;
    const known = HTTP_STATUS[error._tag] !== undefined;
    return {
      ok: false,
      sent: sent || !known,
      status:
        api === 'http'
          ? `${HTTP_STATUS[error._tag] ?? 'Network error'} ${error._tag}`
          : `Failure: ${error._tag}`,
      body:
        'reason' in error && typeof error.reason === 'string'
          ? `${error._tag}: ${error.reason}`
          : `${error._tag}: ${error.message}`,
      ms,
    };
  });

const send = Command.make('send', {
  args: Schema.Struct({ api: Api, level: Level, signedIn: Schema.Boolean }),
  run: ({ api, level, signedIn }) =>
    Effect.gen(function* () {
      const sent = signedIn || level === 'public';
      const answer =
        api === 'http'
          ? yield* settle(api, sent, (yield* HelloHttp)[level])
          : yield* settle(api, sent, (yield* HelloRpc)[level]);
      return { _tag: 'Answered' as const, api, level, answer };
    }),
});

const ApisModel = Schema.Struct({
  caller: Caller,
  switching: Schema.Boolean,
  http: Calls,
  rpc: Calls,
});

type Caller = typeof Caller.Type;

export const Apis = Page.define({
  path: '/apis',
  requires: [CurrentAccount, HelloHttp, HelloRpc],
  metadata: about(
    '/apis',
    'APIs',
    'Two API Workers at two URLs: a public call, an authenticated one and an authorized one on each.',
  ),
  model: ApisModel,
  message: Schema.TaggedUnion({
    Changed: { caller: Caller, switching: Schema.Boolean },
    Send: { api: Api, level: Level },
    Answered: { api: Api, level: Level, answer: Answer },
  }),
});

const keyOf = (caller: Caller) =>
  caller._tag === 'SignedIn' ? caller.id : caller._tag;

export const ApisLive = Apis.build({
  init: () => ({
    model: {
      caller: { _tag: 'Checking' },
      switching: false,
      http: idle,
      rpc: idle,
    },
  }),
  workers: {
    account: {
      run: (self) =>
        Effect.flatMap(CurrentAccount, ({ state }) =>
          Stream.runForEach(state, ({ account, switching }) =>
            self.send({
              _tag: 'Changed',
              caller:
                account._tag === 'SignedIn'
                  ? {
                      _tag: 'SignedIn',
                      id: account.active.id,
                      email: account.active.email,
                    }
                  : { _tag: account._tag },
              switching: switching !== null,
            }),
          ),
        ),
    },
  },
  on: {
    Changed: ({ caller, switching }, { model }) => ({
      model: {
        ...model,
        caller,
        switching,
        ...(keyOf(caller) === keyOf(model.caller)
          ? {}
          : { http: idle, rpc: idle }),
      },
    }),
    Send: ({ api, level }, { model }) => ({
      model: {
        ...model,
        [api]: { ...model[api], [level]: { _tag: 'Sending' } },
      },
      command: send({
        api,
        level,
        signedIn: model.caller._tag === 'SignedIn',
      }),
    }),
    Answered: ({ api, level, answer }, { model }) => ({
      model: {
        ...model,
        [api]: { ...model[api], [level]: { _tag: 'Answered', answer } },
      },
    }),
  },
});
