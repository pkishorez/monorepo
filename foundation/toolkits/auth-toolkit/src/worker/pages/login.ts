import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/next/routing';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  Api,
  LoginData,
  signedOAuthQuery,
  returnDestination,
} from './api/index.ts';
import {
  loadFields,
  loadMessages,
  loadRules,
  pageWorkers,
  readyOf,
  unloaded,
} from './load.ts';
import { LoginQuery } from './routes.ts';
import { Reloads } from './toasts.ts';

const google = Command.make('google', {
  args: Schema.Struct({ returnTo: Schema.String }),
  run: ({ returnTo }) =>
    Effect.gen(function* () {
      const api = yield* Api;
      const here = yield* api.location;
      const oauthQuery = signedOAuthQuery(here.search);
      const errorTo = new URL(here.pathname + here.search, here.origin);
      errorTo.searchParams.delete('error');
      errorTo.searchParams.delete('error_description');
      const url = yield* api.google({
        errorTo: errorTo.href,
        oauthQuery,
        returnTo: oauthQuery ? undefined : new URL(returnTo, here.origin).href,
      });
      yield* api.leave(url);
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'GoogleFailed' as const,
          message: error.message,
        }),
      ),
    ),
});

export const Login = Actor.define('Login', {
  requires: [Api, Reloads, Navigation],
  props: { query: Schema.Struct(LoginQuery), search: Schema.String },
  model: {
    ...loadFields(LoginData),
    leaving: Schema.Boolean,
    failure: Schema.NullOr(Schema.String),
  },
  message: {
    ...loadMessages(LoginData),
    GoogleChosen: {},
    GoogleFailed: { message: Schema.String },
  },
});

const fresh: InstanceOf<typeof Login>['model'] = {
  ...unloaded,
  leaving: false,
  failure: null,
};

export const LoginLive = Login.build({
  init: () => ({ model: fresh }),
  workers: pageWorkers('login', LoginData),
  on: {
    ...loadRules(fresh),
    GoogleChosen: (_, { model, props }) =>
      model.leaving
        ? {}
        : {
            model: { ...model, leaving: true, failure: null },
            command: google({
              returnTo: returnDestination(
                props.query.return_to,
                readyOf(model),
              ),
            }),
          },
    GoogleFailed: ({ message }, { model }) => ({
      model: { ...model, leaving: false, failure: message },
    }),
  },
});
