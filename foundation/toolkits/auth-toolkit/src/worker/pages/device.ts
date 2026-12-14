import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation, Router } from '@kestack/kabuki/next/routing';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api, DeviceData, deviceCodeFailure, deviceHref } from './api/index.ts';
import {
  loadFields,
  loadMessages,
  loadRules,
  pageWorkers,
  readyOf,
  reloaded,
  unloaded,
} from './load.ts';
import { DeviceQuery, routes } from './routes.ts';
import { Reloads } from './toasts.ts';

const answer = Command.make('answer', {
  args: Schema.Struct({
    asked: Schema.String,
    userCode: Schema.String,
    app: Schema.String,
    userId: Schema.String,
    approve: Schema.Boolean,
  }),
  run: ({ asked, app, ...args }) =>
    Effect.gen(function* () {
      const status = yield* (yield* Api).deviceAnswer(args);
      return {
        _tag: 'Answered' as const,
        asked,
        app,
        approved: status === 'approved',
      };
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'AnswerFailed' as const,
          asked,
          code: error.code,
          message: deviceCodeFailure(error.code, error.message),
        }),
      ),
    ),
});

const signInAs = Command.make('signInAs', {
  args: Schema.Struct({ userCode: Schema.String, email: Schema.String }),
  run: ({ userCode, email }) =>
    Effect.gen(function* () {
      const api = yield* Api;
      const here = yield* api.location;
      const back = new URL(
        deviceHref(userCode, email || undefined),
        here.origin,
      ).href;
      const url = yield* api.google({
        returnTo: back,
        errorTo: back,
        loginHint: email || undefined,
      });
      yield* api.leave(url);
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'SignInFailed' as const,
          message: error.message,
        }),
      ),
    ),
});

const CODE_IS_OVER = new Set([
  'invalid_code',
  'expired_code',
  'already_answered',
]);

export const pendingRequest = (data: DeviceData | undefined) =>
  data?.lookup?._tag === 'Found' && data.lookup.status === 'pending'
    ? data.lookup
    : undefined;

const codeOf = (query: {
  readonly code?: string;
  readonly user_code?: string;
}) => (query.code ?? query.user_code ?? '').trim();

export const Device = Actor.define('Device', {
  requires: [Api, Reloads, Navigation],
  props: { query: Schema.Struct(DeviceQuery) },
  state: {
    Asking: { failure: Schema.NullOr(Schema.String) },
    Answering: { code: Schema.String, approve: Schema.Boolean },
    SigningIn: {},
    Done: { code: Schema.String, app: Schema.String, approved: Schema.Boolean },
    Ended: { code: Schema.String, failure: Schema.String },
  },
  model: {
    ...loadFields(DeviceData),
    chosen: Schema.NullOr(Schema.String),
    overrode: Schema.Boolean,
  },
  message: {
    ...loadMessages(DeviceData),
    CodeEntered: { code: Schema.String },
    Chosen: { userId: Schema.String },
    Overrode: { userId: Schema.String },
    Approved: { userId: Schema.String },
    Denied: { userId: Schema.String },
    Answered: {
      asked: Schema.String,
      app: Schema.String,
      approved: Schema.Boolean,
    },
    AnswerFailed: {
      asked: Schema.String,
      code: Schema.String,
      message: Schema.String,
    },
    CodeChanged: {},
    SignInAsChosen: { email: Schema.String },
    SignInFailed: { message: Schema.String },
  },
});

type Model = InstanceOf<typeof Device>['model'];

interface Props {
  readonly query: {
    readonly code?: string;
    readonly user_code?: string;
    readonly account?: string;
  };
}

const answering = (
  props: Props,
  model: Model,
  userId: string,
  approve: boolean,
) => {
  const found = pendingRequest(readyOf(model));
  const code = codeOf(props.query);
  return found
    ? {
        state: { _tag: 'Answering' as const, code, approve },
        command: answer({
          asked: code,
          userCode: found.userCode,
          app: found.app ?? 'your device',
          userId,
          approve,
        }),
      }
    : {};
};

const withCode = (code: string, account: string | undefined) =>
  routes.Device({ code, ...(account ? { account } : {}) });

const entered = (code: string, props: Props) =>
  code.trim()
    ? {
        state: { _tag: 'Asking' as const, failure: null },
        command: Router.push(withCode(code.trim(), props.query.account), {
          resetScroll: false,
        }),
      }
    : {
        state: {
          _tag: 'Asking' as const,
          failure: 'Enter the code your device shows.',
        },
      };

const fresh: Model = { ...unloaded, chosen: null, overrode: false };
const asking = { _tag: 'Asking', failure: null } as const;

export const DeviceLive = Device.build({
  init: () => ({ state: asking, model: fresh }),
  workers: {
    ...pageWorkers('device', DeviceData),
    restart: {
      while: ({ state, props }) =>
        'code' in state && state.code !== codeOf(props.query),
      run: (self) => self.send({ _tag: 'CodeChanged' }),
    },
  },
  on: {
    ...loadRules(fresh, asking),
    CodeChanged: () => ({ state: asking }),
  },
  states: {
    Asking: {
      on: {
        CodeEntered: ({ code }, { props }) => entered(code, props),
        Chosen: ({ userId }, { model }) => ({
          model: { ...model, chosen: userId },
        }),
        Overrode: ({ userId }, { model }) => ({
          model: { ...model, chosen: userId, overrode: true },
        }),
        Approved: ({ userId }, { props, model }) =>
          answering(props, model, userId, true),
        Denied: ({ userId }, { props, model }) =>
          answering(props, model, userId, false),
        SignInAsChosen: ({ email }, { model }) => {
          const found = pendingRequest(readyOf(model));
          return found
            ? {
                state: { _tag: 'SigningIn' },
                command: signInAs({ userCode: found.userCode, email }),
              }
            : {};
        },
      },
    },
    Ended: {
      on: {
        CodeEntered: ({ code }, { props }) => entered(code, props),
      },
    },
    Answering: {
      on: {
        Answered: ({ asked, app, approved }, { state }) =>
          asked === state.code
            ? { state: { _tag: 'Done', code: asked, app, approved } }
            : {},
        AnswerFailed: ({ asked, code, message }, { state, model }) =>
          asked !== state.code
            ? {}
            : CODE_IS_OVER.has(code)
              ? { state: { _tag: 'Ended', code: asked, failure: message } }
              : {
                  state: { _tag: 'Asking', failure: message },
                  ...(code === 'account_not_signed_in'
                    ? { model: reloaded(model, false) }
                    : {}),
                },
      },
    },
    SigningIn: {
      on: {
        SignInFailed: ({ message }) => ({
          state: { _tag: 'Asking', failure: message },
        }),
      },
    },
  },
});
